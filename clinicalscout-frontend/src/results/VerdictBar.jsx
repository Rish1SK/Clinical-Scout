import { VERDICT_ORDER } from "./verdicts";

// One block per requirement. The counts beside it carry the same facts as text.
function VerdictBar({ trial }) {
  const sorted = VERDICT_ORDER.flatMap((v) => trial.requirements.filter((r) => r.verdict === v));
  return (
    <span className="rs-bar" aria-hidden="true">
      {sorted.map((r, i) => (
        <i key={i} className={`rs-bar-${r.verdict}`} />
      ))}
    </span>
  );
}

export default VerdictBar;
