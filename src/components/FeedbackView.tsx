import { DEFAULT_GUIDELINES, FILLERS, MIN_PACE_DURATION_SECONDS, type Analysis } from "../domain/analyzer";
import { ValueKind } from "./ValueKind";

/** Renders an Analysis (live on Results, or read back from storage on the session detail screen). */
export function FeedbackView({ analysis }: { analysis: Analysis }) {
  const g = (analysis.status === "complete" && analysis.guidelines) || DEFAULT_GUIDELINES;
  return (
    <>
      {analysis.status === "not-scorable" ? (
        <div className="notice notice-info" role="status" data-testid="not-scorable">
          <strong>Not scorable</strong>
          {analysis.reason} No score or word rate is shown, because there is no text to measure.
        </div>
      ) : (
        <>
          {analysis.source === "demo" && <p className="badge badge-demo">Feedback on DEMO SAMPLE text, not on your answer</p>}
          {analysis.source === "manual" && (
            <div className="notice notice-info" role="note" data-testid="manual-undercount-warning">
              <strong>Filler words may be undercounted</strong>
              This transcript was typed, and people rarely type &ldquo;um&rdquo; or &ldquo;uh&rdquo;. The filler count below is
              probably lower than what you actually said. Choose &ldquo;Transcribe my recording&rdquo; for a measured count.
            </div>
          )}
          <dl className="metrics">
            <div className="metric">
              <dt>
                Words <ValueKind kind="measured" />
              </dt>
              <dd data-testid="metric-words">{analysis.totalWords}</dd>
            </div>
            <div className="metric">
              <dt>
                Filler words <ValueKind kind="measured" />
              </dt>
              <dd data-testid="metric-fillers">
                {analysis.fillerTotal}
                <small>
                  {Object.entries(analysis.fillerCounts)
                    .map(([k, v]) => `${k} ${v}`)
                    .join(", ") || "none found"}
                </small>
              </dd>
            </div>
            <div className="metric">
              <dt>
                Fillers per 100 words <ValueKind kind="measured" />
              </dt>
              <dd data-testid="metric-filler-rate">{analysis.fillersPer100Words}</dd>
            </div>
            <div className="metric">
              <dt>
                Estimated pace <ValueKind kind="measured" />
              </dt>
              <dd data-testid="metric-pace">
                {analysis.pace.status === "calculated" ? (
                  <>
                    {analysis.pace.wordsPerMinute}
                    <small>words per minute</small>
                  </>
                ) : (
                  <>
                    -<small>{analysis.pace.reason}</small>
                  </>
                )}
              </dd>
            </div>
          </dl>
          <h3>Suggestions</h3>
          {analysis.tips.length === 0 ? (
            <p className="muted">No rule-based flags were triggered.</p>
          ) : (
            <ul>
              {analysis.tips.map((t) => (
                <li key={t.rule} data-testid="tip">
                  <ValueKind kind="guideline" /> {t.message} <span className="rule">(rule: {t.rule})</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      <details>
        <summary>How these numbers are calculated</summary>
        <ul>
          <li>Words: runs of letters or digits; punctuation ignored; &ldquo;don&apos;t&rdquo; counts as one word.</li>
          <li>
            Filler words: {FILLERS.map((f) => f.label).join(", ")}. Repeated letters count the same (&ldquo;ummm&rdquo; =
            um). Words like &ldquo;like&rdquo; are not counted because they are often meaningful.
          </li>
          <li>Fillers per 100 words = filler words / words × 100, rounded to one decimal.</li>
          <li>
            Estimated pace = words / (recording seconds / 60). Calculated only for text you typed (or a live transcript)
            with a recording of at least {MIN_PACE_DURATION_SECONDS} seconds. It is an estimate because typed text may not
            match exactly what you said.
          </li>
          <li>
            Guidelines for {g.answerKind}: more than {g.fillersPer100Max} fillers per 100 words; fewer than {g.minWords}{" "}
            words; pace outside {g.paceWpm.min}-{g.paceWpm.max} words per minute. These bands are choices made for practice,
            not research standards, and they differ by question category.
          </li>
          <li>
            Labels: MEASURED means counted from your transcript and recording. GUIDELINE means a rule of thumb this app
            uses; it is advice, not a score.
          </li>
          <li>There is no overall score. Nothing here uses AI.</li>
        </ul>
        <p className="rule">Analyzer version: {analysis.version}</p>
      </details>
    </>
  );
}
