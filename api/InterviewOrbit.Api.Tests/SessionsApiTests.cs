using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using InterviewOrbit.Api.Data;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace InterviewOrbit.Api.Tests;

/// <summary>
/// Hosts the real API on a fresh, migrated database: a temp SQLite file by default, or a new PostgreSQL
/// database when TEST_DB=postgres (the CI matrix runs both).
/// </summary>
public sealed class SessionsApiFactory : WebApplicationFactory<Program>
{
    private readonly string _provider, _connection, _sqliteFile = "";

    public SessionsApiFactory()
    {
        if (Environment.GetEnvironmentVariable("TEST_DB") == "postgres")
        {
            _provider = "postgres";
            var cs = Environment.GetEnvironmentVariable("TEST_POSTGRES") ?? throw new InvalidOperationException("TEST_POSTGRES not set.");
            _connection = new Npgsql.NpgsqlConnectionStringBuilder(cs) { Database = $"io_api_{Guid.NewGuid():N}" }.ConnectionString;
        }
        else
        {
            _provider = "sqlite";
            _sqliteFile = Path.Combine(Path.GetTempPath(), $"io_api_{Guid.NewGuid():N}.db");
            _connection = $"Data Source={_sqliteFile}";
        }
    }

    protected override void ConfigureWebHost(Microsoft.AspNetCore.Hosting.IWebHostBuilder builder)
    {
        builder.UseSetting("Database:Provider", _provider);
        builder.UseSetting("ConnectionStrings:Default", _connection);
        builder.UseSetting("Database:MigrateOnStartup", "true");
    }

    private bool _cleaned;

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        if (!disposing || _cleaned) return;
        _cleaned = true;
        // Clean up after the host is gone, with our own context: the host's services are already disposed here.
        if (_provider == "postgres")
        {
            using var db = new PostgresDbContext(new Microsoft.EntityFrameworkCore.DbContextOptionsBuilder<PostgresDbContext>()
                .UseNpgsql(_connection).Options);
            db.Database.EnsureDeleted();
        }
        else
        {
            SqliteConnection.ClearAllPools();
            File.Delete(_sqliteFile);
        }
    }
}

public class SessionsApiTests(SessionsApiFactory factory) : IClassFixture<SessionsApiFactory>
{
    private static object ValidSession(string promptId = "team-conflict", string? transcript = "We disagreed about the schema, so I wrote both versions and we tested them.") => new
    {
        promptId,
        durationSeconds = 42.5,
        transcriptSource = "manual",
        transcriptText = transcript,
        status = "complete",
        selfReview = new { situation = true, result = false },
        analysis = new { wordCount = 14, fillerCount = 0, wordsPerMinute = 120.0, feedback = new { tips = new[] { "Add a result." } } },
    };

    [Fact]
    public async Task Post_returns_201_with_location_and_get_returns_the_same_session()
    {
        var client = factory.CreateClient();

        var post = await client.PostAsJsonAsync("/api/sessions", ValidSession());

        Assert.Equal(HttpStatusCode.Created, post.StatusCode);
        Assert.NotNull(post.Headers.Location);
        var created = await post.Content.ReadFromJsonAsync<JsonElement>();

        var get = await client.GetAsync(post.Headers.Location);
        Assert.Equal(HttpStatusCode.OK, get.StatusCode);
        var read = await get.Content.ReadFromJsonAsync<JsonElement>();

        Assert.Equal(created.GetProperty("id").GetString(), read.GetProperty("id").GetString());
        Assert.Equal("team-conflict", read.GetProperty("promptId").GetString());
        Assert.Equal(42.5, read.GetProperty("durationSeconds").GetDouble());
        Assert.Equal("manual", read.GetProperty("transcriptSource").GetString());
        Assert.StartsWith("We disagreed", read.GetProperty("transcriptText").GetString());
        Assert.True(read.GetProperty("selfReview").GetProperty("situation").GetBoolean());
        Assert.Equal(14, read.GetProperty("analysis").GetProperty("wordCount").GetInt32());
        Assert.Equal("Add a result.", read.GetProperty("analysis").GetProperty("feedback").GetProperty("tips")[0].GetString());
    }

    [Fact]
    public async Task Post_without_promptId_returns_400()
    {
        var res = await factory.CreateClient().PostAsJsonAsync("/api/sessions", new { transcriptSource = "manual", status = "complete" });
        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    [Fact]
    public async Task Post_with_unknown_promptId_returns_400()
    {
        var res = await factory.CreateClient().PostAsJsonAsync("/api/sessions", ValidSession(promptId: "not-a-prompt"));
        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    [Fact]
    public async Task Post_with_a_transcript_over_20000_characters_returns_413()
    {
        var res = await factory.CreateClient().PostAsJsonAsync("/api/sessions", ValidSession(transcript: new string('a', 20_001)));
        Assert.Equal(HttpStatusCode.RequestEntityTooLarge, res.StatusCode);
    }

    [Fact]
    public async Task Post_with_audio_is_rejected()
    {
        var res = await factory.CreateClient().PostAsJsonAsync("/api/sessions",
            new { promptId = "team-conflict", transcriptSource = "manual", status = "complete", audio = "UklGRg==" });
        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    [Fact]
    public async Task Get_with_an_unknown_id_returns_404()
    {
        var res = await factory.CreateClient().GetAsync($"/api/sessions/{Guid.NewGuid()}");
        Assert.Equal(HttpStatusCode.NotFound, res.StatusCode);
    }
}

public class PromptSeedTests
{
    [Fact]
    public void A_migrated_database_has_the_12_prompts()
    {
        using var t = new TestDatabase();
        Assert.Equal(12, t.NewContext().Prompts.Count());
    }

    [Fact]
    public void Seed_prompt_ids_match_the_web_app_catalog()
    {
        // Walk up from the test output folder to the repo root and read the web app's catalog.
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !File.Exists(Path.Combine(dir.FullName, "src", "domain", "prompts.ts"))) dir = dir.Parent;
        Assert.NotNull(dir);
        var source = File.ReadAllText(Path.Combine(dir!.FullName, "src", "domain", "prompts.ts"));
        var webIds = System.Text.RegularExpressions.Regex.Matches(source, "id: \"([^\"]+)\"").Select(m => m.Groups[1].Value).Order().ToArray();

        Assert.Equal(webIds, SeedData.Prompts.Select(p => p.Id).Order().ToArray());
    }
}
