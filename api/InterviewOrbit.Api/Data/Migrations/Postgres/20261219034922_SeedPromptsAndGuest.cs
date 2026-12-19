using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace InterviewOrbit.Api.Data.Migrations.Postgres
{
    /// <inheritdoc />
    public partial class SeedPromptsAndGuest : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.InsertData(
                table: "Prompts",
                columns: new[] { "Id", "Category", "Hint", "Text" },
                values: new object[,]
                {
                    { "beh-challenge", "Behavioral", "Situation, the action you personally took, and a measurable result.", "Tell me about a time you faced a significant challenge at work or school. How did you handle it?" },
                    { "beh-mistake", "Behavioral", "Own the mistake, explain the fix, and show what you changed afterward.", "Describe a mistake you made and what you learned from it." },
                    { "comm-technical", "Communication", "Use an analogy, avoid jargon, and check for understanding.", "Explain a technical concept you know well to someone without a technical background." },
                    { "lead-initiative", "Leadership", "Why it mattered, how you got buy-in, and the result.", "Tell me about a time you took initiative without being asked." },
                    { "prob-ambiguous", "Problem solving", "How you reduced uncertainty: questions asked, assumptions tested, risks managed.", "Describe a problem you solved with incomplete information. What was your approach?" },
                    { "prob-deadline", "Problem solving", "How you prioritized, what you cut, and how you communicated trade-offs.", "Tell me about a time you had to deliver under a tight deadline." },
                    { "team-conflict", "Teamwork", "Stay neutral about the other person and focus on the outcome for the team.", "Tell me about a disagreement with a teammate. How was it resolved?" },
                    { "team-support", "Teamwork", "What you noticed, what you offered, and what changed as a result.", "Give an example of how you helped a struggling team member or project." },
                    { "tech-api-design", "Technical", "The endpoints, who can see what, one trade-off you would accept, and how you would test it.", "Design an API for saving and listing a user's practice sessions. What would you build, and what trade-offs matter?" },
                    { "tech-debug-prod", "Technical", "What differs in production, how you narrow the cause, the fix, and how you prove it stays fixed.", "A bug only shows up in production, not on your machine. Walk me through how you would find and fix it." },
                    { "tech-learn", "Technical", "What you needed it for, how you learned, a first small win, and what you would do differently.", "Tell me about a technology you had to learn quickly for a project. How did you get productive?" },
                    { "tech-testing", "Technical", "What is risky, which kinds of tests you use, and how you check a test can fail.", "How do you decide what to test, and how do you know a test is actually protecting you?" }
                });

            migrationBuilder.InsertData(
                table: "Users",
                columns: new[] { "Id", "CreatedAt", "DisplayName" },
                values: new object[] { new Guid("00000000-0000-0000-0000-000000000001"), new DateTime(2026, 12, 18, 0, 0, 0, 0, DateTimeKind.Utc), "Guest" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DeleteData(
                table: "Prompts",
                keyColumn: "Id",
                keyValue: "beh-challenge");

            migrationBuilder.DeleteData(
                table: "Prompts",
                keyColumn: "Id",
                keyValue: "beh-mistake");

            migrationBuilder.DeleteData(
                table: "Prompts",
                keyColumn: "Id",
                keyValue: "comm-technical");

            migrationBuilder.DeleteData(
                table: "Prompts",
                keyColumn: "Id",
                keyValue: "lead-initiative");

            migrationBuilder.DeleteData(
                table: "Prompts",
                keyColumn: "Id",
                keyValue: "prob-ambiguous");

            migrationBuilder.DeleteData(
                table: "Prompts",
                keyColumn: "Id",
                keyValue: "prob-deadline");

            migrationBuilder.DeleteData(
                table: "Prompts",
                keyColumn: "Id",
                keyValue: "team-conflict");

            migrationBuilder.DeleteData(
                table: "Prompts",
                keyColumn: "Id",
                keyValue: "team-support");

            migrationBuilder.DeleteData(
                table: "Prompts",
                keyColumn: "Id",
                keyValue: "tech-api-design");

            migrationBuilder.DeleteData(
                table: "Prompts",
                keyColumn: "Id",
                keyValue: "tech-debug-prod");

            migrationBuilder.DeleteData(
                table: "Prompts",
                keyColumn: "Id",
                keyValue: "tech-learn");

            migrationBuilder.DeleteData(
                table: "Prompts",
                keyColumn: "Id",
                keyValue: "tech-testing");

            migrationBuilder.DeleteData(
                table: "Users",
                keyColumn: "Id",
                keyValue: new Guid("00000000-0000-0000-0000-000000000001"));
        }
    }
}
