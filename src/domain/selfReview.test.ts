import { describe, expect, it } from "vitest";
import { analyze } from "./analyzer";
import { RUBRICS } from "./rubrics";
import { emptyReview, isReviewComplete, isSelfReview, reviewCounts } from "./selfReview";
import { createSession, isInterviewSession } from "./sessionFactory";

/** BTHOR-11: the self-review is tied to a rubric version, validated on read, and saved with the session. */
describe("self-review (BTHOR-11)", () => {
  const rubric = RUBRICS.technical;

  it("starts empty with the rubric id and version", () => {
    expect(emptyReview(rubric)).toEqual({ rubricId: "technical", rubricVersion: "technical/1", marks: {} });
  });

  it("is complete only when every criterion has a mark, and counts each mark", () => {
    const review = emptyReview(rubric);
    rubric.criteria.slice(0, 4).forEach((c, i) => (review.marks[c.id] = i % 2 ? "partial" : "present"));
    expect(isReviewComplete(review, rubric)).toBe(false);
    review.marks[rubric.criteria[4]!.id] = "missing";
    expect(isReviewComplete(review, rubric)).toBe(true);
    expect(reviewCounts(review)).toEqual({ present: 2, partial: 2, missing: 1 });
  });

  it("rejects malformed stored reviews", () => {
    expect(isSelfReview({ rubricId: "star", rubricVersion: "star/1", marks: { situation: "present" } })).toBe(true);
    expect(isSelfReview({ rubricId: "star", rubricVersion: "star/1", marks: { situation: "great" } })).toBe(false);
    expect(isSelfReview({ rubricId: "star", marks: {} })).toBe(false);
    expect(isSelfReview({ rubricId: "star", rubricVersion: "star/1", marks: [] })).toBe(false);
  });

  const base = {
    id: "s1",
    now: new Date("2026-12-04T12:00:00Z"),
    promptId: "tech-debug-prod",
    durationSeconds: 30,
    transcript: { source: "manual" as const, text: "I would compare production and local." },
    analysis: analyze({ text: "I would compare production and local.", source: "manual", durationSeconds: 30 }),
  };

  it("saves the marks with the session, and the saved session still validates", () => {
    const review = { ...emptyReview(rubric), marks: { relevance: "present" as const, tradeoff: "missing" as const } };
    const session = createSession({ ...base, selfReview: review });
    expect(session.selfReview).toEqual(review);
    expect(session.selfReview).not.toBe(review); // a copy, so later edits on screen can't change the saved record
    expect(isInterviewSession(session)).toBe(true);
  });

  it("leaves an unmarked review out, and rejects a session whose stored review is damaged", () => {
    expect(createSession({ ...base, selfReview: emptyReview(rubric) }).selfReview).toBeUndefined();
    const damaged = { ...createSession(base), selfReview: { rubricId: "technical", rubricVersion: "technical/1", marks: { relevance: 5 } } };
    expect(isInterviewSession(damaged)).toBe(false);
  });
});
