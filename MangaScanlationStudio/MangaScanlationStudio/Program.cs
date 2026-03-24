using MangaScanlationStudio.Helpers;
using MangaScanlationStudio.Hubs;
using MangaScanlationStudio.Interfaces;
using MangaScanlationStudio.Interfaces.Sources;
using MangaScanlationStudio.Models.Entity;
using MangaScanlationStudio.Services;
using MangaScanlationStudio.Services.Sources;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using Serilog;
using System.Text;

var builder = WebApplication.CreateBuilder(args);

// 1. Configurazione di Serilog per il logging
Log.Logger = new LoggerConfiguration()
    .ReadFrom.Configuration(builder.Configuration)
    .CreateLogger();

Log.Information("Registering services for Manga Scanlation Studio...");

builder.Host.UseSerilog(); // Metodo moderno di .NET 8 per agganciare Serilog all'Host

builder.Services.AddControllers();
builder.Services.AddSignalR();

// 2. Stringa di connessione e DbContext (Migliorato con Retry)
string connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? throw new Exception("Stringa di connessione non trovata");

builder.Services.AddDbContext<ApplicationDbContext>(options =>
    options.UseSqlServer(connectionString, sqlOptions =>
    {
        sqlOptions.EnableRetryOnFailure(
            maxRetryCount: 5,
            maxRetryDelay: TimeSpan.FromSeconds(30),
            errorNumbersToAdd: null);
    })
);

// 3. Configurazione JWT
var jwt = builder.Configuration.GetSection("Jwt");
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = jwt["Issuer"],
            ValidAudience = jwt["Audience"],
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt["Key"]!))
        };
        options.Events = new JwtBearerEvents
        {
            OnMessageReceived = context =>
            {
                var accessToken = context.Request.Query["access_token"];
                var path = context.HttpContext.Request.Path;
                // Se la richiesta è per il nostro Hub e ha il token nell'URL, leggilo!
                if (!string.IsNullOrEmpty(accessToken) && path.StartsWithSegments("/hubs/pipeline"))
                {
                    context.Token = accessToken;
                }
                return Task.CompletedTask;
            }
        };
    });

// 4. Configurazione Identity
builder.Services.AddIdentityCore<ApplicationUser>(option =>
{
    option.SignIn.RequireConfirmedEmail = true;
    option.Password.RequiredLength = 8;
    option.Password.RequireUppercase = true;
    option.Password.RequireLowercase = true;
    option.User.RequireUniqueEmail = true;
})
    .AddRoles<IdentityRole>()
    .AddEntityFrameworkStores<ApplicationDbContext>()
    .AddSignInManager<SignInManager<ApplicationUser>>()
    .AddDefaultTokenProviders();

// 5. DIPENDENZE MANGA 
// ── HttpClient per MangaDex API ──
builder.Services.AddHttpClient("MangaDexClient", client =>
{
    client.BaseAddress = new Uri(builder.Configuration["MangaDex:BaseUrl"]
        ?? "https://api.mangadex.org");
    client.Timeout = TimeSpan.FromSeconds(30);
    client.DefaultRequestHeaders.Add(
        "User-Agent", "MangaScanlationStudio/1.0 (contact: aithonscan@gmail.com)");
});

// ── HttpClient per download immagini (URL assoluti, nessuna BaseAddress) ──
builder.Services.AddHttpClient("ImageDownloadClient", client =>
{
    client.Timeout = TimeSpan.FromSeconds(60);
});

builder.Services.AddHttpClient("MangaFireService", client =>
{
    client.BaseAddress = new Uri(builder.Configuration["MangaFireService:BaseUrl"] ?? "http://localhost:8002");
    client.Timeout = TimeSpan.FromMinutes(2); // ricerca + download sono lenti
});



// ── Servizi esistenti ──
builder.Services.AddScoped<JwtTokenService>();
builder.Services.AddScoped<AuthService>();
builder.Services.AddScoped<IEmailSender, SmtpEmailSender>();
builder.Services.AddScoped<IUserService, UserService>();
builder.Services.AddScoped<IChapterService, ChapterService>();
builder.Services.AddScoped<IFileStorageService, FileStorageService>();
builder.Services.AddScoped<ISeriesService, SeriesService>();
builder.Services.AddScoped<IMetadataService, MetadataService>();
builder.Services.AddScoped<IPythonPipelineService, PythonPipelineService>();
builder.Services.AddScoped<OcrNormalizationService>();
builder.Services.AddScoped<ITranslationGroupingService, TranslationGroupingService>();
builder.Services.AddScoped<ITranslationService, TranslationService>();
builder.Services.AddScoped<ITypesetterPayloadBuilder, TypesetterPayloadBuilder>();
builder.Services.AddScoped<ITypesetterPayloadValidator, TypesetterPayloadValidator>();
builder.Services.AddScoped<IGlossaryService, GlossaryService>();
builder.Services.AddScoped<IPublicReaderService, PublicReaderService>();
builder.Services.AddScoped<WatermarkDetectionService>();
builder.Services.AddScoped<IImageStorageService, ImageStorageService>();
builder.Services.AddScoped<IMangaDexService, MangaDexService>();
builder.Services.AddScoped<ISeriesImportService, SeriesImportService>();
builder.Services.AddScoped<IMangaFireConnector, MangaFireConnector>();

// 6. Policy di autorizzazione
builder.Services.AddAuthorization(option =>
{
    option.AddPolicy("RequireAdminRole", policy => policy.RequireRole("Admin"));
    option.AddPolicy("AdminOrUser", policy => policy.RequireRole("Admin", "User"));
});

// 7. Configurazione CORS
var allowedOrigins = builder.Configuration
    .GetSection("Frontend:AllowedOrigins")
    .Get<string[]>() ?? Array.Empty<string>();

builder.Services.AddCors(options =>
{
    options.AddPolicy("DevCors", policy =>
    {
        policy.WithOrigins(allowedOrigins)
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials();
    });
});

builder.Services.AddEndpointsApiExplorer();

// 8. Swagger per JWT
builder.Services.AddSwaggerGen(option =>
{
    option.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme()
    {
        Name = "Authorization",
        In = ParameterLocation.Header,
        Type = SecuritySchemeType.Http,
        Scheme = "Bearer"
    });
    option.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "Bearer" }
            },
            Array.Empty<string>()
        }
    });
});

var app = builder.Build();

// MIGLIORAMENTO: Logga ogni chiamata HTTP automaticamente
app.UseSerilogRequestLogging();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();

    try
    {
        await DbHelper.InitializeDatabaseAsync<ApplicationDbContext>(app);
    }
    catch (Exception ex)
    {
        Log.Fatal(ex.Message);
        await Log.CloseAndFlushAsync();
        Environment.Exit(1);
    }
}

app.UseHttpsRedirection();
app.UseCors("DevCors");
app.UseAuthentication();
app.UseAuthorization();
app.UseStaticFiles();
app.MapControllers();
app.MapHub<PipelineHub>("/hubs/pipeline");

Log.Information("Starting API Engine...");
app.Run();
