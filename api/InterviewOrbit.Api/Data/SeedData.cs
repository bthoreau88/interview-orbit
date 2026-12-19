namespace InterviewOrbit.Api.Data;

/// <summary>
/// Rows every database starts with (BTHOR-59). The prompts are the same 12 as src/domain/prompts.ts;
/// a test fails if the two lists drift apart.
/// </summary>
public static class SeedData
{
    /// <summary>
    /// Until sign-in exists (BTHOR-22), every saved session belongs to this one guest user.
    /// </summary>
    public static readonly User GuestUser = new()
    {
        Id = Guid.Parse("00000000-0000-0000-0000-000000000001"),
        DisplayName = "Guest",
        CreatedAt = new DateTime(2026, 12, 18, 0, 0, 0, DateTimeKind.Utc),
    };

    public static readonly Prompt[] Prompts =
    [
        new() { Id = "beh-challenge", Category = "Behavioral", Text = "Tell me about a time you faced a significant challenge at work or school. How did you handle it?", Hint = "Situation, the action you personally took, and a measurable result." },
        new() { Id = "beh-mistake", Category = "Behavioral", Text = "Describe a mistake you made and what you learned from it.", Hint = "Own the mistake, explain the fix, and show what you changed afterward." },
        new() { Id = "team-conflict", Category = "Teamwork", Text = "Tell me about a disagreement with a teammate. How was it resolved?", Hint = "Stay neutral about the other person and focus on the outcome for the team." },
        new() { Id = "team-support", Category = "Teamwork", Text = "Give an example of how you helped a struggling team member or project.", Hint = "What you noticed, what you offered, and what changed as a result." },
        new() { Id = "prob-ambiguous", Category = "Problem solving", Text = "Describe a problem you solved with incomplete information. What was your approach?", Hint = "How you reduced uncertainty: questions asked, assumptions tested, risks managed." },
        new() { Id = "prob-deadline", Category = "Problem solving", Text = "Tell me about a time you had to deliver under a tight deadline.", Hint = "How you prioritized, what you cut, and how you communicated trade-offs." },
        new() { Id = "lead-initiative", Category = "Leadership", Text = "Tell me about a time you took initiative without being asked.", Hint = "Why it mattered, how you got buy-in, and the result." },
        new() { Id = "comm-technical", Category = "Communication", Text = "Explain a technical concept you know well to someone without a technical background.", Hint = "Use an analogy, avoid jargon, and check for understanding." },
        new() { Id = "tech-debug-prod", Category = "Technical", Text = "A bug only shows up in production, not on your machine. Walk me through how you would find and fix it.", Hint = "What differs in production, how you narrow the cause, the fix, and how you prove it stays fixed." },
        new() { Id = "tech-api-design", Category = "Technical", Text = "Design an API for saving and listing a user's practice sessions. What would you build, and what trade-offs matter?", Hint = "The endpoints, who can see what, one trade-off you would accept, and how you would test it." },
        new() { Id = "tech-testing", Category = "Technical", Text = "How do you decide what to test, and how do you know a test is actually protecting you?", Hint = "What is risky, which kinds of tests you use, and how you check a test can fail." },
        new() { Id = "tech-learn", Category = "Technical", Text = "Tell me about a technology you had to learn quickly for a project. How did you get productive?", Hint = "What you needed it for, how you learned, a first small win, and what you would do differently." },
    ];
}
