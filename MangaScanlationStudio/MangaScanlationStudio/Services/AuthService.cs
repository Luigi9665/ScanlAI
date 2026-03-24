using MangaScanlationStudio.Exceptions;
using MangaScanlationStudio.Helpers;
using MangaScanlationStudio.Models.DTOs.Requests;
using MangaScanlationStudio.Models.DTOs.Response;
using MangaScanlationStudio.Models.Entity;
using MangaScanlationStudio.Interfaces;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Serilog;
using System.Net;

namespace MangaScanlationStudio.Services
{
    public class AuthService : ServiceBase
    {

        private UserManager<ApplicationUser> _userManager;

        private JwtTokenService _jwtTokenService;

        private IConfiguration _configuration;

        private readonly IEmailSender _emailSender;

        public AuthService(ApplicationDbContext applicationDbContext, UserManager<ApplicationUser> userManager, JwtTokenService jwtTokenService, IConfiguration configuration, IEmailSender emailSender) : base(applicationDbContext)
        {
            _userManager = userManager;
            _jwtTokenService = jwtTokenService;
            _configuration = configuration;
            _emailSender = emailSender;
        }

        private async Task<RefreshToken> CreateAndSaveRefreshToken(ApplicationUser user)
        {
            var newToken = new RefreshToken
            {
                Token = Guid.NewGuid().ToString("N"),
                UserId = user.Id,
                ExpiresAt = DateTime.UtcNow.AddDays(7),
                CreatedAt = DateTime.UtcNow,
                IsRevoked = false
            };
            await _applicationDbContext.RefreshTokens.AddAsync(newToken);
            try
            {
                await SaveChangeAsync();
                Console.WriteLine(newToken.Id);
                return newToken;
            }
            catch (DbUpdateException ex)
            {
                Log.Error(ex, "Errore salvataggio RefreshToken");
                throw new Exception("Errore interno durante la generazione del token. Riprova più tardi.");
            }

        }


        public async Task<AuthResponseDto> RefreshTokenAsync(string refreshToken)
        {
            try
            {
                var existingToken = await _applicationDbContext.RefreshTokens
                    .Include(rt => rt.User)
                    .FirstOrDefaultAsync(rt => rt.Token == refreshToken);

                // controllo se il refresh token esiste, se non è stato revocato, se la data di scadenza non supera la data odierna e se l'user è attivo
                if (existingToken == null
                    || existingToken.IsRevoked
                    || existingToken.ExpiresAt <= DateTime.UtcNow
                    || existingToken.User.IsDeleted)
                {
                    throw new UnauthorizedAccessException("Invalid refresh token");
                }

                // revoco il vecchio token
                existingToken.IsRevoked = true;
                _applicationDbContext.RefreshTokens.Update(existingToken);

                //genero un nuovo Jwt
                var roles = await _userManager.GetRolesAsync(existingToken.User);
                string newJwt = _jwtTokenService.GenerateAccessToken(existingToken.User, roles);

                //genero un nuovo refresh token
                var newRefreshToken = await CreateAndSaveRefreshToken(existingToken.User);

                //imposto la scadenza del token 
                var expiration = DateTime.UtcNow.AddMinutes(double.Parse(_configuration["Jwt:AccessTokenExpirationMinutes"]!));



                return new AuthResponseDto
                {
                    AccessToken = newJwt,
                    RefreshToken = newRefreshToken.Token,
                    ExpiresAt = expiration
                };

            }
            catch (UnauthorizedAccessException)
            {
                // token invalido → 401
                throw;
            }
            catch (DbUpdateException ex)
            {
                Log.Error(ex, "Errore salvataggio refresh token");
                throw new Exception("Errore interno durante la generazione del token. Riprova più tardi.");
            }
            catch (Exception ex)
            {
                Log.Error(ex, "Errore interno AuthService.RefreshTokenAsync");
                throw new Exception("Errore interno durante la generazione del token. Riprova più tardi.");
            }
        }

        public async Task<bool> RegisterUser(RegisterUserDto userDto)
        {
            // 1) Normalizzo email e username per controllare duplicati in modo consistente
            var normalizedEmail = userDto.Email.Trim().ToUpperInvariant();
            var existEmail = await _userManager.Users
                .AsNoTracking()
                .AnyAsync(um => um.NormalizedEmail == normalizedEmail);

            if (existEmail)
            {
                // uso la mia CheckException per segnalare al controller un 409 specifico
                throw new CheckException("email", "Email is already used");
            }

            var normalizedUsername = userDto.UserName.Trim().ToUpperInvariant();
            var existUsername = await _userManager.Users
                .AsNoTracking()
                .AnyAsync(um => um.NormalizedUserName == normalizedUsername);

            if (existUsername)
            {
                throw new CheckException("username", "Username is already used");
            }

            try
            {
                // 2) Creo l'utente con EmailConfirmed = false (la conferma arriverà via link)
                ApplicationUser newUser = new ApplicationUser
                {
                    UserName = userDto.UserName,
                    Email = userDto.Email,
                    Name = userDto.FirstName,
                    LastName = userDto.LastName,
                    CreatedAt = DateTime.UtcNow,
                    Id = Guid.NewGuid().ToString(),
                    IsDeleted = false,
                    EmailConfirmed = false,
                    LockoutEnabled = false,
                };

                // Creo l'utente in Identity
                IdentityResult result = await _userManager.CreateAsync(newUser, userDto.Password);
                if (!result.Succeeded)
                {
                    // Se qualcosa va storto qui, loggo i dettagli e ritorno false al controller
                    Log.Error("Registration failed: {@Errors}", result.Errors);
                    return false;
                }

                // 3) Assegno il ruolo base "User"
                var roleResult = await _userManager.AddToRoleAsync(newUser, StringConstants.UserRole);
                if (!roleResult.Succeeded)
                {
                    Log.Error("AddToRole failed during registration: {@Errors}", roleResult.Errors);
                    // In un mondo perfetto qui potrei anche fare una rollback logica,
                    // ma per ora mi limito a segnalarlo come fallimento generale.
                    return false;
                }

                // 4) Genero il token di conferma email
                var token = await _userManager.GenerateEmailConfirmationTokenAsync(newUser);

                // Base URL del frontend (per costruire il link che l'utente cliccherà)
                var frontendBase = _configuration["Frontend:BaseUrl"]?.TrimEnd('/') ?? "https://localhost:3000";

                // 5) Encodo il token per poterlo mettere sicuro nella querystring
                var encodedToken = Uri.EscapeDataString(token);

                // Link che il frontend gestirà (pagina di conferma email)
                var confirmLink = $"{frontendBase}/confirm-email?userId={newUser.Id}&token={encodedToken}";

                var subject = "Conferma il tuo account MangaScanlationStudio";

                var introHtml = $@"
                              <p style=""margin:0 0 8px 0;"">Ciao <strong>{WebUtility.HtmlEncode(newUser.UserName)}</strong>,</p>
                              <p style=""margin:0 0 8px 0;"">
                                Benvenuto in <strong>MangaScanlationStudio</strong>! Per completare la registrazione,
                                conferma il tuo indirizzo email cliccando il pulsante qui sotto.
                              </p>
                              <p style=""margin:0 0 8px 0;"">
                                Dopo la conferma potrai accedere al tuo workspace e gestire capitoli, gruppi e revisioni in modo centralizzato.
                              </p>
                            ";

                var body = BuildEmailHtml(
                    title: "Conferma il tuo account",
                    introHtml: introHtml,
                    buttonLabel: "Conferma email",
                    buttonUrl: confirmLink,
                    footerNote: "Se non hai creato tu questo account, puoi ignorare questa email."
                );

                try
                {
                    await _emailSender.SendEmailAsync(newUser.Email!, subject, body);
                }
                catch (Exception mailEx)
                {
                    Log.Error(mailEx, "Errore durante l'invio dell'email di conferma per l'utente {UserId}", newUser.Id);
                }


                // Se sono arrivato qui, l'utente è creato (e ha il ruolo).
                return true;
            }
            catch (CheckException)
            {
                // Le CheckException devono risalire al controller per restituire 409
                throw;
            }
            catch (Exception ex)
            {
                // Qualsiasi altra eccezione generica finisce in un false,
                // così il controller restituisce un 400 e non un 500.
                Log.Error(ex, "Registration failed (unexpected error)");
                return false;
            }
        }


        // ================== CONFIRM EMAIL ================== //
        public async Task ConfirmEmailAsync(ConfirmEmailDto dto)
        {
            // Nota per il me-futuro:
            // Il token che arriva dal frontend è URL-encoded (perché l'ho messo in querystring con EscapeDataString).
            // Prima di passarlo a Identity devo fare UNescape, altrimenti Identity lo vede diverso e lo considera "Invalid token".

            if (string.IsNullOrWhiteSpace(dto.UserId))
                throw new CheckException("userId", "UserId is required");

            if (string.IsNullOrWhiteSpace(dto.Token))
                throw new CheckException("token", "Token is required");

            var user = await _userManager.FindByIdAsync(dto.UserId);
            if (user is null || user.IsDeleted)
                throw new CheckException("userId", "User not found");

            // 🔹 Decodifico il token dalla forma URL-encoded ("...%2B...%3D%3D") a quella originale con + / =
            var decodedToken = Uri.UnescapeDataString(dto.Token);

            var result = await _userManager.ConfirmEmailAsync(user, decodedToken);

            if (!result.Succeeded)
            {
                // Per debug futuro: se vuoi vedere perché fallisce, logga result.Errors
                Log.Warning("Email confirmation failed for user {UserId}: {@Errors}", user.Id, result.Errors);
                throw new CheckException("token", "Invalid token.");
            }

            // A questo punto Identity ha già impostato EmailConfirmed = true e salvato le modifiche.
        }


        // service per il login dell'utente
        public async Task<AuthResponseDto> Login(LoginUserDto loginUser)
        {
            // Nota per me futuro:
            // Questo metodo ora NON ingoia più gli errori restituendo un dto vuoto.
            // Lancia UnauthorizedAccessException con messaggi diversi (codici interni)
            // che il controller mappa in messaggi leggibili per il frontend.

            try
            {
                // 1) Cerco l'utente per email
                var user = await _userManager.FindByEmailAsync(loginUser.Email);

                // se non esiste o è soft-deleted → login non valido
                if (user is null || user.IsDeleted)
                {
                    // uso una stringa "codice" nel Message così il controller può distinguere
                    throw new UnauthorizedAccessException("UserNotFound");
                }

                // 2) Blocco login se l'email non è stata confermata
                if (!user.EmailConfirmed)
                {
                    // questo verrà intercettato nel controller e trasformato in messaggio
                    // "Devi confermare la tua email..."
                    throw new UnauthorizedAccessException("EmailNotConfirmed");
                }

                // 3) Verifico la password
                bool passwordValid = await _userManager.CheckPasswordAsync(user, loginUser.Password);
                if (!passwordValid)
                {
                    throw new UnauthorizedAccessException("InvalidPassword");
                }

                // 4) Recupero i ruoli e genero il JWT
                var roles = await _userManager.GetRolesAsync(user);
                string newJwt = _jwtTokenService.GenerateAccessToken(user, roles);

                // 5) Genero un nuovo refresh token e lo salvo in DB
                var newRefreshToken = await CreateAndSaveRefreshToken(user);

                // 6) Calcolo la scadenza dell'access token
                var expiration = DateTime.UtcNow.AddMinutes(
                    double.Parse(_configuration["Jwt:AccessTokenExpirationMinutes"]!)
                );

                if (newRefreshToken is not null)
                {
                    return new AuthResponseDto
                    {
                        AccessToken = newJwt,
                        RefreshToken = newRefreshToken.Token,
                        ExpiresAt = expiration
                    };
                }

                // caso raro: non sono riuscito a generare il refresh token
                throw new Exception("Errore nella generazione del refresh token");
            }
            catch (UnauthorizedAccessException ex)
            {
                // Qui loggo ma RILANCIO, così il controller decide cosa rispondere.
                Log.Warning(ex, "Login fallito per motivi di autenticazione (codice: {Code})", ex.Message);
                throw;
            }
            catch (Exception ex)
            {
                // Eccezioni non previste → 500 dal controller
                Log.Error(ex, "Errore interno AuthService.Login");
                throw;
            }
        }


        //service per il logout dell'utente, impostanto il refresh token come revocato
        public async Task<bool> Logout(string refreshToken)
        {
            try
            {
                var existingToken = await _applicationDbContext.RefreshTokens
                    .FirstOrDefaultAsync(rt => rt.Token == refreshToken);
                if (existingToken == null || existingToken.IsRevoked)
                {
                    return false;
                }
                existingToken.IsRevoked = true;
                _applicationDbContext.RefreshTokens.Update(existingToken);
                return await SaveChangeAsync();
            }
            catch (DbUpdateException ex)
            {
                Log.Error(ex, "Errore salvataggio refresh token");
                throw new Exception("Errore interno durante la generazione del token. Riprova più tardi.");
            }
            catch (Exception ex)
            {
                Log.Error(ex, "Logout failed");
                return false;
            }
        }

        //service per il controllo duplicato email
        public async Task<bool> IsEmailAvailableAsync(string email)
        {
            var normalized = email.Trim().ToUpperInvariant();

            var existingEmail = await _userManager.Users
                .AsNoTracking()
                .AnyAsync(rt => rt.NormalizedEmail == normalized);

            return !existingEmail;

        }

        //service per il controllo duplicato username
        public async Task<bool> IsUsernameAvailableAsync(string username)
        {
            var normalized = username.Trim().ToUpperInvariant();

            var existingUsername = await _userManager.Users
                .AsNoTracking()
                .AnyAsync(rt => rt.NormalizedUserName == normalized);

            return !existingUsername;

        }

        //prova effettuata per revocare tutti i refresh token di un utente
        private async Task RevokeAllRefreshTokensForUserAsync(string userId)
        {
            var activeTokens = await _applicationDbContext.RefreshTokens
                .Where(rt =>
                    rt.UserId == userId &&
                    !rt.IsRevoked &&
                    rt.ExpiresAt > DateTime.UtcNow)
                .ToListAsync();

            if (!activeTokens.Any())
                return;

            foreach (var token in activeTokens)
            {
                token.IsRevoked = true;
            }

            _applicationDbContext.RefreshTokens.UpdateRange(activeTokens);
        }

        // ================== FORGOT PASSWORD ================== //
        public async Task ForgotPasswordAsync(ForgotPasswordDto dto, string resetUrlBase)
        {
            var email = dto.Email.Trim();

            var user = await _userManager.Users
                .FirstOrDefaultAsync(u => u.NormalizedEmail == email.ToUpperInvariant());

            if (user is null || user.IsDeleted)
            {
                return;
            }

            var oldTokens = await _applicationDbContext.PasswordResetTokens
                .Where(t => t.UserId == user.Id && t.UsedAt == null && t.ExpiresAt > DateTime.UtcNow)
                .ToListAsync();

            foreach (var t in oldTokens)
            {
                t.UsedAt = DateTime.UtcNow;
            }

            var rawToken = Guid.NewGuid().ToString("N") + Guid.NewGuid().ToString("N");
            var expiresAt = DateTime.UtcNow.AddMinutes(60);

            var resetToken = new PasswordResetToken
            {
                Id = Guid.NewGuid(),
                UserId = user.Id,
                Token = rawToken,
                ExpiresAt = expiresAt,
                CreatedAt = DateTime.UtcNow,
                UsedAt = null
            };

            await _applicationDbContext.PasswordResetTokens.AddAsync(resetToken);
            await SaveChangeAsync();

            var encodedToken = WebUtility.UrlEncode(rawToken);
            var link = $"{resetUrlBase}?token={encodedToken}";

            var subject = "Reset della password MangaScanlationStudio";

            var introHtml = $@"
              <p style=""margin:0 0 8px 0;"">Ciao <strong>{WebUtility.HtmlEncode(user.UserName)}</strong>,</p>
              <p style=""margin:0 0 8px 0;"">
                Hai richiesto il reset della password per il tuo account 
                <strong>MangaScanlationStudio</strong>.
              </p>
              <p style=""margin:0 0 8px 0;"">
                Clicca sul pulsante qui sotto per impostare una nuova password.
                Il link resterà valido per <strong>60 minuti</strong>.
              </p>
            ";

            var body = BuildEmailHtml(
                title: "Reimposta la tua password",
                introHtml: introHtml,
                buttonLabel: "Reimposta password",
                buttonUrl: link,
                footerNote: "Se non hai richiesto tu il reset, puoi ignorare questa email."
            );

            await _emailSender.SendEmailAsync(user.Email!, subject, body);


        }

        // ================== RESET PASSWORD ================== //
        public async Task ResetPasswordAsync(ResetPasswordDto dto)
        {
            // 1) Normalizzo e controllo il token di reset
            var rawToken = dto.Token?.Trim() ?? string.Empty;
            if (string.IsNullOrEmpty(rawToken))
            {
                throw new CheckException("token", "Token is required");
            }

            // 2) Cerco il token di reset valido
            var token = await _applicationDbContext.PasswordResetTokens
                .Include(t => t.User)
                .FirstOrDefaultAsync(t =>
                    t.Token == rawToken &&
                    t.ExpiresAt > DateTime.UtcNow &&
                    t.UsedAt == null);

            if (token is null || token.User is null || token.User.IsDeleted)
            {
                throw new CheckException("token", "Token is invalid or expired");
            }

            var user = token.User;

            // 3) Validazione della nuova password usando i validator di Identity
            var validators = _userManager.PasswordValidators;
            var errors = new List<IdentityError>();

            foreach (var v in validators)
            {
                var result = await v.ValidateAsync(_userManager, user, dto.NewPassword);
                if (!result.Succeeded)
                {
                    errors.AddRange(result.Errors);
                }
            }

            if (errors.Any())
            {
                var message = errors.First().Description;
                throw new CheckException("password", message);
            }

            // 4) Imposto il nuovo hash della password
            user.PasswordHash = _userManager.PasswordHasher.HashPassword(user, dto.NewPassword);

            // (opzionale ma carino) aggiorno il SecurityStamp di Identity
            // così, se un domani usi i cookie di Identity, invalida anche quelli
            await _userManager.UpdateSecurityStampAsync(user);

            // 5) Marco il token di reset come usato
            token.UsedAt = DateTime.UtcNow;
            _applicationDbContext.PasswordResetTokens.Update(token);

            // 6) REVOCO TUTTI I REFRESH TOKEN ATTIVI DI QUESTO UTENTE
            var activeRefreshTokens = await _applicationDbContext.RefreshTokens
                .Where(rt =>
                    rt.UserId == user.Id &&
                    !rt.IsRevoked &&
                    rt.ExpiresAt > DateTime.UtcNow)
                .ToListAsync();

            foreach (var rt in activeRefreshTokens)
            {
                rt.IsRevoked = true;
            }

            if (activeRefreshTokens.Count > 0)
            {
                _applicationDbContext.RefreshTokens.UpdateRange(activeRefreshTokens);
            }

            // 7) Salvo l'utente con la nuova password
            var resultUpdate = await _userManager.UpdateAsync(user);
            if (!resultUpdate.Succeeded)
            {
                Log.Error("Errore durante l'update della password: {@Errors}", resultUpdate.Errors);
                throw new Exception("Impossibile aggiornare la password in questo momento.");
            }

            // 8) Commit finale di tutto (token reset + refresh token revocati)
            await SaveChangeAsync();
        }


        // ================== TEMPLATE EMAIL ================== //
        private string BuildEmailHtml(string title, string introHtml, string buttonLabel, string buttonUrl, string? footerNote = null)
        {
            // NB: introHtml può contenere <p> già formattati.
            var safeFooter = footerNote ?? "Questa è una mail automatica, non rispondere a questo indirizzo.";

            return $@"
<!DOCTYPE html>
<html lang=""it"">
<head>
  <meta charset=""UTF-8"" />
  <meta name=""viewport"" content=""width=device-width, initial-scale=1.0"" />
  <title>{WebUtility.HtmlEncode(title)}</title>
</head>
<body style=""margin:0;padding:0;background-color:#020617;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;"">
  <table width=""100%"" cellpadding=""0"" cellspacing=""0"" role=""presentation"" style=""background-color:#020617;padding:24px 0;"">
    <tr>
      <td align=""center"">
        <table width=""100%"" cellpadding=""0"" cellspacing=""0"" role=""presentation"" style=""max-width:520px;margin:0 auto;background:radial-gradient(circle_at_top,#1f2937,#020617);border-radius:16px;border:1px solid #27272a;box-shadow:0 24px 80px rgba(0,0,0,0.75);overflow:hidden;"">
          <!-- Header brand -->
          <tr>
            <td style=""padding:18px 24px;border-bottom:1px solid rgba(39,39,42,0.9);background:linear-gradient(to right,#0b0b10,#111827);"">
              <div style=""display:flex;align-items:center;gap:8px;color:#e5e5e5;font-size:13px;font-weight:700;"">
                <div style=""width:26px;height:26px;border-radius:999px;border:1px solid rgba(251,146,60,0.4);background:radial-gradient(circle at 30% 0,#f97316,#fb923c);display:flex;align-items:center;justify-content:center;color:#020617;font-size:16px;"">
                  M
                </div>
                <span style=""letter-spacing:0.04em;text-transform:uppercase;font-size:11px;color:#f97316;"">MangaScanlationStudio</span>
              </div>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style=""padding:22px 24px 20px 24px;color:#e5e5e5;font-size:14px;line-height:1.6;"">
              <h1 style=""margin:0 0 12px 0;font-size:18px;font-weight:800;color:#f9fafb;"">{WebUtility.HtmlEncode(title)}</h1>
              <div style=""margin-bottom:22px;font-size:13px;color:#d4d4d8;"">
                {introHtml}
              </div>

              {(string.IsNullOrWhiteSpace(buttonUrl) ? "" : $@"
              <div style=""margin:24px 0 18px 0;text-align:center;"">
                <a href=""{buttonUrl}""
                   style=""display:inline-block;padding:10px 20px;border-radius:999px;background:linear-gradient(to right,#f97316,#fb923c);color:#020617;font-weight:700;font-size:13px;text-decoration:none;box-shadow:0 0 0 1px rgba(15,23,42,0.9),0 12px 30px rgba(0,0,0,0.75);"">
                  {WebUtility.HtmlEncode(buttonLabel)}
                </a>
              </div>
              ")}

              <p style=""margin:0;font-size:11px;color:#71717a;"">{WebUtility.HtmlEncode(safeFooter)}</p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style=""padding:12px 24px 16px 24px;border-top:1px solid rgba(39,39,42,0.9);background:linear-gradient(to right,#020617,#050816);text-align:center;"">
              <p style=""margin:0;font-size:10px;color:#52525b;"">
                © {DateTime.UtcNow.Year} MangaScanlationStudio · AithonScan
              </p>
            </td>
          </tr>
        </table>

        <p style=""margin-top:16px;font-size:10px;color:#6b7280;max-width:520px;text-align:center;"">
          Se il pulsante non funziona, copia e incolla questo link nel browser:
          <br />
          <span style=""color:#9ca3af;word-break:break-all;"">{WebUtility.HtmlEncode(buttonUrl)}</span>
        </p>
      </td>
    </tr>
  </table>
</body>
</html>";
        }


    }
}

