using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace MangaScanlationStudio.Models.Entity
{
    public class ApplicationDbContext : IdentityDbContext<ApplicationUser, IdentityRole, string>
    {
        public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options) : base(options)
        {
        }

        protected override void OnModelCreating(ModelBuilder builder)
        {
            base.OnModelCreating(builder);

            var cascadeFKs = builder.Model.GetEntityTypes()
                .SelectMany(t => t.GetForeignKeys())
                .Where(fk => !fk.IsOwnership && fk.DeleteBehavior == DeleteBehavior.Cascade);

            foreach (var fk in cascadeFKs)
            {
                fk.DeleteBehavior = DeleteBehavior.Restrict;
            }

            builder.Entity<PasswordResetToken>()
                .HasIndex(t => new { t.UserId, t.Token, t.ExpiresAt });

            builder.Entity<Chapter>()
                .HasOne(c => c.Series)
                .WithMany(s => s.Chapters)
                .HasForeignKey(c => c.SeriesId)
                .OnDelete(DeleteBehavior.Cascade);

            builder.Entity<GlossaryTerm>()
                .HasOne(g => g.Series)
                .WithMany(s => s.GlossaryTerms)
                .HasForeignKey(g => g.SeriesId)
                .OnDelete(DeleteBehavior.Cascade);

            builder.Entity<Panel>()
                .HasOne(p => p.Chapter)
                .WithMany(c => c.Panels)
                .HasForeignKey(p => p.ChapterId)
                .OnDelete(DeleteBehavior.Cascade);

            builder.Entity<TextBlock>()
                .HasOne(t => t.TranslationGroup)
                .WithMany(g => g.TextBlocks)
                .HasForeignKey(t => t.TranslationGroupId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.Entity<TranslationGroup>()
                .HasOne(g => g.Panel)
                .WithMany(p => p.TranslationGroups)
                .HasForeignKey(g => g.PanelId)
                .OnDelete(DeleteBehavior.Cascade);

            builder.Entity<TextBlock>()
                .HasOne(t => t.TranslationGroup)
                .WithMany(g => g.TextBlocks)
                .HasForeignKey(t => t.TranslationGroupId)
                .OnDelete(DeleteBehavior.SetNull);

            builder.Entity<Panel>()
                .HasIndex(p => new { p.ChapterId, p.PageNumber })
                .IsUnique();

            builder.Entity<TextBlock>()
                .HasIndex(t => new { t.PanelId, t.ReadingOrder });

            builder.Entity<TranslationGroup>()
                .HasIndex(g => g.PanelId);

            builder.Entity<Series>()
                .HasMany(s => s.Genres)
                .WithMany(g => g.Series)
                .UsingEntity(j => j.ToTable("SeriesGenres"));

            builder.Entity<Series>()
                .HasOne(s => s.Author)
                .WithMany(a => a.Series)
                .HasForeignKey(s => s.AuthorId)
                .OnDelete(DeleteBehavior.SetNull);

            builder.Entity<Series>()
                .HasOne(s => s.Artist)
                .WithMany(a => a.Series)
                .HasForeignKey(s => s.ArtistId)
                .OnDelete(DeleteBehavior.SetNull);

            builder.Entity<Series>()
                .HasOne(s => s.Studio)
                .WithMany(st => st.Series)
                .HasForeignKey(s => s.StudioId)
                .OnDelete(DeleteBehavior.SetNull);
        }

        public DbSet<ApplicationUser> AspNetUsers { get; set; }
        public DbSet<RefreshToken> RefreshTokens { get; set; }
        public DbSet<PasswordResetToken> PasswordResetTokens { get; set; }

        public DbSet<Author> Authors { get; set; }
        public DbSet<Artist> Artists { get; set; }
        public DbSet<Studio> Studios { get; set; }
        public DbSet<Series> Series { get; set; }
        public DbSet<Chapter> Chapters { get; set; }
        public DbSet<Genre> Genres { get; set; }
        public DbSet<Panel> Panels { get; set; }
        public DbSet<TextBlock> TextBlocks { get; set; }
        public DbSet<TranslationGroup> TranslationGroups { get; set; }
        public DbSet<GlossaryTerm> GlossaryTerms { get; set; }
    }
}