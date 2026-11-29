/**
 * Says where a number on the Results screen comes from (BTHOR-13).
 * MEASURED: counted from the transcript and the recording.
 * GUIDELINE: a rule of thumb this app applies; advice, not a score.
 * There is no AI kind yet, because nothing on Results comes from a model. When something does, it gets its own label.
 */
export type ValueKindName = "measured" | "guideline";

const TEXT: Record<ValueKindName, string> = { measured: "MEASURED", guideline: "GUIDELINE" };
const TITLE: Record<ValueKindName, string> = {
  measured: "Counted from your transcript and recording",
  guideline: "A rule of thumb used by this app, not a score",
};

export function ValueKind({ kind }: { kind: ValueKindName }) {
  return (
    <span className={`value-kind value-kind-${kind}`} data-kind={kind} title={TITLE[kind]}>
      {TEXT[kind]}
    </span>
  );
}
