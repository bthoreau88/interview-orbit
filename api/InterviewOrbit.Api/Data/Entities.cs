namespace InterviewOrbit.Api.Data;

// Server-side shape of what the web app keeps in IndexedDB today (docs/architecture/DATA_CONTRACT.md).
// Audio is never stored, same as in the browser.

public class User
{
    public Guid Id { get; set; }
    public required string DisplayName { get; set; }
    public DateTime CreatedAt { get; set; }

    public List<PracticeSession> Sessions { get; } = [];
}

/// <summary>An interview question from the catalog. The id is the same slug the web app uses, e.g. "team-conflict".</summary>
public class Prompt
{
    public required string Id { get; set; }
    public required string Category { get; set; }
    public required string Text { get; set; }
    public required string Hint { get; set; }
}

public class PracticeSession
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public User? User { get; set; }

    public required string PromptId { get; set; }
    public Prompt? Prompt { get; set; }

    public DateTime CreatedAt { get; set; }
    public double? DurationSeconds { get; set; }

    /// <summary>live, manual, demo or none. Stored as text so the value is readable in the database.</summary>
    public required string TranscriptSource { get; set; }
    public string? TranscriptText { get; set; }

    /// <summary>complete or not-scorable.</summary>
    public required string Status { get; set; }

    /// <summary>The user's own rubric check (BTHOR-11), kept as the JSON the web app produces.</summary>
    public string? SelfReviewJson { get; set; }

    public DeliveryAnalysis? Analysis { get; set; }
}

/// <summary>The delivery feedback computed for one session (word count, fillers, pace, tips).</summary>
public class DeliveryAnalysis
{
    public Guid Id { get; set; }
    public Guid PracticeSessionId { get; set; }

    public int WordCount { get; set; }
    public int FillerCount { get; set; }
    public double? WordsPerMinute { get; set; }

    /// <summary>The full feedback object from the analyzer, so nothing is lost while the schema settles.</summary>
    public required string FeedbackJson { get; set; }
}
