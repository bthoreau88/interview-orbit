using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace InterviewOrbit.Api.Data;

/// <summary>
/// The model, shared by both databases. SQLite is used for local runs and tests, PostgreSQL for hosting.
/// Each provider gets its own subclass so it can keep its own migrations: column types differ
/// (a Guid is TEXT in SQLite and uuid in PostgreSQL), so one migration set can't serve both.
/// </summary>
public abstract class InterviewOrbitDbContext(DbContextOptions options) : DbContext(options)
{
    public const int MaxTranscriptLength = 20_000; // same limit as the web app (DATA_CONTRACT.md)

    public DbSet<User> Users => Set<User>();
    public DbSet<Prompt> Prompts => Set<Prompt>();
    public DbSet<PracticeSession> PracticeSessions => Set<PracticeSession>();
    public DbSet<DeliveryAnalysis> DeliveryAnalyses => Set<DeliveryAnalysis>();

    protected override void ConfigureConventions(ModelConfigurationBuilder c)
    {
        // All times are UTC. SQLite stores a DateTime as plain text and hands it back with no time zone, which .NET
        // then treats as local time (a session saved at 18:00 UTC read back as 02:00 the next day in a test).
        // This converter makes every DateTime go in as UTC and come back marked as UTC, on both databases.
        c.Properties<DateTime>().HaveConversion<UtcDateTimeConverter>();
    }

    private sealed class UtcDateTimeConverter() : Microsoft.EntityFrameworkCore.Storage.ValueConversion.ValueConverter<DateTime, DateTime>(
        v => v.Kind == DateTimeKind.Utc ? v : v.ToUniversalTime(),
        v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<User>(e =>
        {
            e.Property(u => u.DisplayName).HasMaxLength(100);
            e.HasData(SeedData.GuestUser);
        });

        b.Entity<Prompt>(e =>
        {
            e.Property(p => p.Id).HasMaxLength(64);
            e.Property(p => p.Category).HasMaxLength(40);
            e.Property(p => p.Text).HasMaxLength(500);
            e.Property(p => p.Hint).HasMaxLength(500);
            e.HasData(SeedData.Prompts);
        });

        b.Entity<PracticeSession>(e =>
        {
            e.Property(s => s.TranscriptSource).HasMaxLength(10);
            e.Property(s => s.Status).HasMaxLength(20);
            e.Property(s => s.TranscriptText).HasMaxLength(MaxTranscriptLength);
            e.HasOne(s => s.User).WithMany(u => u.Sessions).HasForeignKey(s => s.UserId).OnDelete(DeleteBehavior.Cascade);
            // A prompt can be retired from the catalog without deleting anyone's history.
            e.HasOne(s => s.Prompt).WithMany().HasForeignKey(s => s.PromptId).OnDelete(DeleteBehavior.Restrict);
            e.HasIndex(s => new { s.UserId, s.CreatedAt }); // history list: newest first per user
        });

        b.Entity<DeliveryAnalysis>(e =>
        {
            e.HasOne<PracticeSession>().WithOne(s => s.Analysis)
                .HasForeignKey<DeliveryAnalysis>(a => a.PracticeSessionId).OnDelete(DeleteBehavior.Cascade);
        });
    }
}

public class SqliteDbContext(DbContextOptions<SqliteDbContext> options) : InterviewOrbitDbContext(options);

public class PostgresDbContext(DbContextOptions<PostgresDbContext> options) : InterviewOrbitDbContext(options);

// Design-time factories, so `dotnet ef` can build each context without starting the web app.
// The connection strings here are only used to generate migrations, never to run them in production.

public class SqliteDesignTimeFactory : IDesignTimeDbContextFactory<SqliteDbContext>
{
    public SqliteDbContext CreateDbContext(string[] args) =>
        new(new DbContextOptionsBuilder<SqliteDbContext>()
            .UseSqlite(Environment.GetEnvironmentVariable("IO_SQLITE") ?? "Data Source=interview-orbit.db").Options);
}

public class PostgresDesignTimeFactory : IDesignTimeDbContextFactory<PostgresDbContext>
{
    public PostgresDbContext CreateDbContext(string[] args) =>
        new(new DbContextOptionsBuilder<PostgresDbContext>()
            .UseNpgsql(Environment.GetEnvironmentVariable("IO_POSTGRES")
                ?? "Host=localhost;Database=interview_orbit;Username=postgres;Password=postgres").Options);
}
