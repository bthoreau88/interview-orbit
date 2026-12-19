using System.Text.Json;
using InterviewOrbit.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace InterviewOrbit.Api.Sessions;

/// <summary>
/// POST /api/sessions and GET /api/sessions/{id} (BTHOR-58), following DATA_CONTRACT.md section 4.
/// Mapped only when a database is configured, so the hosted API without one is unchanged.
/// </summary>
public static class SessionEndpoints
{
    private static readonly string[] Sources = ["live", "manual", "demo", "none"];
    private static readonly string[] Statuses = ["complete", "not-scorable"];
    private static readonly string[] AudioFields = ["audio", "audioBlob", "audioBase64", "recording"];

    public record AnalysisDto(int WordCount, int FillerCount, double? WordsPerMinute, JsonElement Feedback);
    public record SessionResponse(Guid Id, string PromptId, DateTime CreatedAt, double? DurationSeconds,
        string TranscriptSource, string? TranscriptText, string Status, JsonElement? SelfReview, AnalysisDto? Analysis);

    public static IEndpointRouteBuilder MapSessions(this IEndpointRouteBuilder app)
    {
        app.MapPost("/api/sessions", Save);
        app.MapGet("/api/sessions/{id:guid}", Get);
        return app;
    }

    private static async Task<IResult> Save(HttpRequest request, InterviewOrbitDbContext db)
    {
        JsonDocument doc;
        try { doc = await JsonDocument.ParseAsync(request.Body); }
        catch (JsonException) { return Problem(400, "The body must be a JSON object."); }
        using var parsed = doc;
        var body = doc.RootElement;
        if (body.ValueKind != JsonValueKind.Object) return Problem(400, "The body must be a JSON object.");

        // Audio never leaves the device through this endpoint, same rule as the web app's storage.
        foreach (var f in AudioFields)
            if (body.TryGetProperty(f, out _)) return Problem(400, $"Audio is not accepted ('{f}').");

        var promptId = Str(body, "promptId");
        if (string.IsNullOrWhiteSpace(promptId)) return Problem(400, "promptId is required.");
        var source = Str(body, "transcriptSource");
        if (source is null || !Sources.Contains(source)) return Problem(400, "transcriptSource must be live, manual, demo or none.");
        var status = Str(body, "status");
        if (status is null || !Statuses.Contains(status)) return Problem(400, "status must be complete or not-scorable.");
        var transcript = Str(body, "transcriptText");
        if (transcript?.Length > InterviewOrbitDbContext.MaxTranscriptLength)
            return Problem(413, $"transcriptText is over {InterviewOrbitDbContext.MaxTranscriptLength} characters.");
        if (!await db.Prompts.AnyAsync(p => p.Id == promptId)) return Problem(400, $"Unknown promptId '{promptId}'.");

        double? duration = body.TryGetProperty("durationSeconds", out var d) && d.ValueKind == JsonValueKind.Number ? d.GetDouble() : null;
        if (duration < 0) return Problem(400, "durationSeconds can't be negative.");

        var session = new PracticeSession
        {
            Id = Guid.NewGuid(), // the server makes the id; a client-sent id is ignored
            UserId = SeedData.GuestUser.Id,
            PromptId = promptId,
            CreatedAt = DateTime.UtcNow,
            DurationSeconds = duration,
            TranscriptSource = source,
            TranscriptText = transcript,
            Status = status,
            SelfReviewJson = body.TryGetProperty("selfReview", out var sr) && sr.ValueKind == JsonValueKind.Object ? sr.GetRawText() : null,
        };
        if (body.TryGetProperty("analysis", out var a) && a.ValueKind == JsonValueKind.Object)
        {
            if (!a.TryGetProperty("wordCount", out var wc) || wc.ValueKind != JsonValueKind.Number ||
                !a.TryGetProperty("fillerCount", out var fc) || fc.ValueKind != JsonValueKind.Number)
                return Problem(400, "analysis needs wordCount and fillerCount.");
            session.Analysis = new DeliveryAnalysis
            {
                Id = Guid.NewGuid(),
                WordCount = wc.GetInt32(),
                FillerCount = fc.GetInt32(),
                WordsPerMinute = a.TryGetProperty("wordsPerMinute", out var w) && w.ValueKind == JsonValueKind.Number ? w.GetDouble() : null,
                FeedbackJson = a.TryGetProperty("feedback", out var fb) ? fb.GetRawText() : "{}",
            };
        }

        db.PracticeSessions.Add(session);
        await db.SaveChangesAsync(); // 201 only after the commit
        var stored = await Load(db, session.Id);
        return Results.Created($"/api/sessions/{session.Id}", stored);
    }

    private static async Task<IResult> Get(Guid id, InterviewOrbitDbContext db) =>
        await Load(db, id) is { } s ? Results.Ok(s) : Problem(404, "No session with that id.");

    private static async Task<SessionResponse?> Load(InterviewOrbitDbContext db, Guid id)
    {
        var s = await db.PracticeSessions.AsNoTracking().Include(x => x.Analysis).FirstOrDefaultAsync(x => x.Id == id);
        if (s is null) return null;
        return new SessionResponse(s.Id, s.PromptId, s.CreatedAt, s.DurationSeconds, s.TranscriptSource, s.TranscriptText, s.Status,
            s.SelfReviewJson is null ? null : JsonDocument.Parse(s.SelfReviewJson).RootElement.Clone(),
            s.Analysis is null ? null : new AnalysisDto(s.Analysis.WordCount, s.Analysis.FillerCount, s.Analysis.WordsPerMinute,
                JsonDocument.Parse(s.Analysis.FeedbackJson).RootElement.Clone()));
    }

    private static string? Str(JsonElement o, string name) =>
        o.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() : null;

    private static IResult Problem(int status, string detail) => Results.Problem(detail: detail, statusCode: status);
}
