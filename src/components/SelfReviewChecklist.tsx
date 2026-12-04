import type { Rubric } from "../domain/rubrics";
import { MARK_LABELS, REVIEW_MARKS, reviewCounts, type ReviewMark, type SelfReview } from "../domain/selfReview";

/**
 * One fieldset per rubric criterion with Present / Partial / Missing (BTHOR-11).
 * Editable on Results before saving; read-only on a saved session.
 */
export function SelfReviewChecklist({
  rubric,
  review,
  onChange,
  readOnly = false,
}: {
  rubric: Rubric;
  review: SelfReview;
  onChange?: (next: SelfReview) => void;
  readOnly?: boolean;
}) {
  const counts = reviewCounts(review);
  const marked = rubric.criteria.filter((c) => review.marks[c.id]).length;
  const set = (criterionId: string, mark: ReviewMark) =>
    onChange?.({ ...review, marks: { ...review.marks, [criterionId]: mark } });

  return (
    <div className="stack" data-testid="self-review">
      <p className="muted">
        {rubric.name} rubric (<span className="mono">{review.rubricVersion}</span>). Your own judgment of your answer,
        not a score.
      </p>
      <ol className="review-list">
        {rubric.criteria.map((c) => {
          const current = review.marks[c.id];
          return (
            <li key={c.id}>
              <fieldset className="review-item" data-criterion={c.id} disabled={readOnly}>
                <legend>
                  <strong>{c.label}</strong>
                </legend>
                <p className="muted review-desc">{c.description}</p>
                <div className="review-marks" role="presentation">
                  {REVIEW_MARKS.map((m) => (
                    <label key={m} className={`review-mark review-mark-${m}`} data-checked={current === m ? "true" : undefined}>
                      <input
                        type="radio"
                        name={`review-${c.id}`}
                        value={m}
                        checked={current === m}
                        onChange={() => set(c.id, m)}
                      />
                      <span>{MARK_LABELS[m]}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            </li>
          );
        })}
      </ol>
      <p data-testid="self-review-summary" aria-live="polite">
        {marked} of {rubric.criteria.length} marked: {counts.present} present, {counts.partial} partial,{" "}
        {counts.missing} missing.
      </p>
    </div>
  );
}
