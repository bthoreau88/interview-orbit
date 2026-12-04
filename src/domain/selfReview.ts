import type { Rubric } from "./rubrics";

/**
 * Self-review checklist (BTHOR-11). After the feedback, the user marks each criterion of the question's rubric as
 * present, partial or missing in their own answer. It is the user's judgment, not a score, and it is saved with the
 * session so History shows it again. The rubric id and version are saved too, so a later rubric change can't
 * silently reinterpret old marks.
 */
export type ReviewMark = "present" | "partial" | "missing";
export const REVIEW_MARKS: readonly ReviewMark[] = ["present", "partial", "missing"];
export const MARK_LABELS: Record<ReviewMark, string> = { present: "Present", partial: "Partial", missing: "Missing" };

export interface SelfReview {
  rubricId: string;
  rubricVersion: string;
  marks: Record<string, ReviewMark>;
}

export function emptyReview(rubric: Rubric): SelfReview {
  return { rubricId: rubric.id, rubricVersion: rubric.version, marks: {} };
}

/** True once every criterion of the rubric has a mark. */
export function isReviewComplete(review: SelfReview, rubric: Rubric): boolean {
  return rubric.criteria.every((c) => { const m = review.marks[c.id]; return m !== undefined && REVIEW_MARKS.includes(m); });
}

export function reviewCounts(review: SelfReview): Record<ReviewMark, number> {
  const counts: Record<ReviewMark, number> = { present: 0, partial: 0, missing: 0 };
  for (const mark of Object.values(review.marks)) if (REVIEW_MARKS.includes(mark)) counts[mark]++;
  return counts;
}

/** Shape check for a self-review read back from storage. */
export function isSelfReview(value: unknown): value is SelfReview {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  if (typeof v.rubricId !== "string" || typeof v.rubricVersion !== "string") return false;
  if (typeof v.marks !== "object" || v.marks === null || Array.isArray(v.marks)) return false;
  return Object.values(v.marks as Record<string, unknown>).every((m) => REVIEW_MARKS.includes(m as ReviewMark));
}
