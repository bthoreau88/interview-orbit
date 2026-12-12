using InterviewOrbit.Api.Data;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace InterviewOrbit.Api.Tests;

/// <summary>
/// Opens a fresh, migrated database for one test. SQLite in memory by default; set TEST_DB=postgres and
/// TEST_POSTGRES=&lt;connection string&gt; to run the same tests against PostgreSQL (BTHOR-21 does this in CI).
/// Running the real migrations, not EnsureCreated, means the tests also prove the migrations work.
/// </summary>
public sealed class TestDatabase : IDisposable
{
    private readonly SqliteConnection? _sqlite;
    private readonly string? _postgres; // kept here: Npgsql strips the password from the context's copy once it opens
    public InterviewOrbitDbContext Context { get; }
    public string Provider { get; }

    public TestDatabase()
    {
        if (Environment.GetEnvironmentVariable("TEST_DB") == "postgres")
        {
            Provider = "postgres";
            var cs = Environment.GetEnvironmentVariable("TEST_POSTGRES")
                ?? throw new InvalidOperationException("TEST_DB=postgres needs TEST_POSTGRES set.");
            // A new database per test keeps tests independent; it is dropped in Dispose.
            var builder = new Npgsql.NpgsqlConnectionStringBuilder(cs) { Database = $"io_test_{Guid.NewGuid():N}" };
            _postgres = builder.ConnectionString;
            Context = new PostgresDbContext(new DbContextOptionsBuilder<PostgresDbContext>().UseNpgsql(_postgres).Options);
        }
        else
        {
            Provider = "sqlite";
            _sqlite = new SqliteConnection("Data Source=:memory:");
            _sqlite.Open(); // the in-memory database lives as long as this connection
            Context = new SqliteDbContext(new DbContextOptionsBuilder<SqliteDbContext>().UseSqlite(_sqlite).Options);
        }
        Context.Database.Migrate();
    }

    /// <summary>A second context on the same database, so a read can't be served from the first one's cache.</summary>
    public InterviewOrbitDbContext NewContext() => Provider == "postgres"
        ? new PostgresDbContext(new DbContextOptionsBuilder<PostgresDbContext>().UseNpgsql(_postgres).Options)
        : new SqliteDbContext(new DbContextOptionsBuilder<SqliteDbContext>().UseSqlite(_sqlite!).Options);

    public void Dispose()
    {
        if (Provider == "postgres") Context.Database.EnsureDeleted();
        Context.Dispose();
        _sqlite?.Dispose();
    }
}

public class PracticeSessionStoreTests
{
    private static (User user, Prompt prompt) SeedUserAndPrompt(InterviewOrbitDbContext db)
    {
        var user = new User { Id = Guid.NewGuid(), DisplayName = "Test user", CreatedAt = DateTime.UtcNow };
        var prompt = new Prompt
        {
            Id = "team-conflict",
            Category = "Teamwork",
            Text = "Tell me about a disagreement with a teammate. How was it resolved?",
            Hint = "Stay neutral about the other person and focus on the outcome for the team.",
        };
        db.AddRange(user, prompt);
        db.SaveChanges();
        return (user, prompt);
    }

    [Fact]
    public void Runs_on_the_database_CI_asked_for()
    {
        // Guards the PostgreSQL CI job: if TEST_DB were ignored, it would quietly test SQLite twice.
        using var t = new TestDatabase();
        var expected = Environment.GetEnvironmentVariable("TEST_DB") == "postgres" ? "Npgsql" : "Sqlite";
        Assert.Contains(expected, t.Context.Database.ProviderName);
    }

    [Fact]
    public void Migration_creates_the_four_tables()
    {
        using var t = new TestDatabase();
        Assert.Empty(t.Context.Database.GetPendingMigrations());
        // Each query fails if its table is missing.
        Assert.Equal(0, t.Context.Users.Count());
        Assert.Equal(0, t.Context.Prompts.Count());
        Assert.Equal(0, t.Context.PracticeSessions.Count());
        Assert.Equal(0, t.Context.DeliveryAnalyses.Count());
    }

    [Fact]
    public void A_saved_session_reads_back_with_its_analysis()
    {
        using var t = new TestDatabase();
        var (user, prompt) = SeedUserAndPrompt(t.Context);
        var created = new DateTime(2026, 12, 12, 18, 0, 0, DateTimeKind.Utc);
        var session = new PracticeSession
        {
            Id = Guid.NewGuid(),
            UserId = user.Id,
            PromptId = prompt.Id,
            CreatedAt = created,
            DurationSeconds = 42.3,
            TranscriptSource = "manual",
            TranscriptText = "I, um, planned the sprint and, uh, reviewed tests.",
            Status = "complete",
            SelfReviewJson = """{"marks":{"structure":"yes"}}""",
            Analysis = new DeliveryAnalysis
            {
                Id = Guid.NewGuid(),
                WordCount = 10,
                FillerCount = 2,
                WordsPerMinute = 14.2,
                FeedbackJson = """{"tips":[]}""",
            },
        };
        t.Context.PracticeSessions.Add(session);
        t.Context.SaveChanges();

        using var read = t.NewContext();
        var loaded = read.PracticeSessions.Include(s => s.Analysis).Single(s => s.Id == session.Id);

        Assert.Equal("team-conflict", loaded.PromptId);
        Assert.Equal(user.Id, loaded.UserId);
        Assert.Equal(created, loaded.CreatedAt);
        Assert.Equal(DateTimeKind.Utc, loaded.CreatedAt.Kind); // SQLite used to hand this back as local time
        Assert.Equal(42.3, loaded.DurationSeconds);
        Assert.Equal("manual", loaded.TranscriptSource);
        Assert.Equal(session.TranscriptText, loaded.TranscriptText);
        Assert.Equal("complete", loaded.Status);
        Assert.Equal(session.SelfReviewJson, loaded.SelfReviewJson);
        Assert.NotNull(loaded.Analysis);
        Assert.Equal(2, loaded.Analysis.FillerCount);
        Assert.Equal(14.2, loaded.Analysis.WordsPerMinute);
    }

    [Fact]
    public void Deleting_a_user_deletes_their_sessions_and_analyses()
    {
        using var t = new TestDatabase();
        var (user, prompt) = SeedUserAndPrompt(t.Context);
        t.Context.PracticeSessions.Add(new PracticeSession
        {
            Id = Guid.NewGuid(), UserId = user.Id, PromptId = prompt.Id, CreatedAt = DateTime.UtcNow,
            TranscriptSource = "none", Status = "not-scorable",
            Analysis = new DeliveryAnalysis { Id = Guid.NewGuid(), FeedbackJson = "{}" },
        });
        t.Context.SaveChanges();

        t.Context.Users.Remove(user);
        t.Context.SaveChanges();

        using var read = t.NewContext();
        Assert.Equal(0, read.PracticeSessions.Count());
        Assert.Equal(0, read.DeliveryAnalyses.Count());
        Assert.Equal(1, read.Prompts.Count()); // the catalog is untouched
    }

    [Fact]
    public void A_prompt_that_has_sessions_cannot_be_deleted()
    {
        using var t = new TestDatabase();
        var (user, prompt) = SeedUserAndPrompt(t.Context);
        t.Context.PracticeSessions.Add(new PracticeSession
        {
            Id = Guid.NewGuid(), UserId = user.Id, PromptId = prompt.Id, CreatedAt = DateTime.UtcNow,
            TranscriptSource = "none", Status = "not-scorable",
        });
        t.Context.SaveChanges();

        // Fresh context with nothing tracked, so it's the database's foreign key that refuses, not EF.
        using var other = t.NewContext();
        other.Prompts.Remove(other.Prompts.Single());
        Assert.Throws<DbUpdateException>(() => other.SaveChanges());
    }
}
