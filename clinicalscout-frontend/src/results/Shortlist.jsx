import VerdictBar from "./VerdictBar";
import { describeCounts, overallResult } from "./verdicts";

function stateLabel(state, states, index) {
  if (state === "queued") {
    const place = states.slice(0, index + 1).filter((s) => s === "queued").length;
    return `Waiting, number ${place} in line`;
  }
  return { checking: "Checking now", failed: "Could not be checked" }[state] ?? "Not checked";
}

function Shortlist({ patient, trials, states, ready, openIndex, onOpen, onCheck }) {
  return (
    <>
      <h2>{ready ? `Your shortlist: ${trials.length} trials` : "Your shortlist"}</h2>
      <p className="rs-facts">{patient}</p>
      {trials.map((trial, i) => {
        const state = states[i];
        if (state === "hidden") return <div key={trial.id} className="rs-ghost" />;
        return (
          <div key={trial.id}>
            <button
              type="button"
              className="rs-card"
              aria-current={i === openIndex}
              onClick={() => onOpen(i)}
            >
              <b>{trial.title}</b>
              <span className="rs-card-sub">
                {trial.label} · {trial.distance}
              </span>
              {state === "done" ? (
                <>
                  <VerdictBar trial={trial} />
                  <span className="rs-card-result">{overallResult(trial)}</span>
                  <span className="rs-card-state">{describeCounts(trial)}</span>
                </>
              ) : (
                <span className="rs-card-result">{stateLabel(state, states, i)}</span>
              )}
            </button>
            {["unchecked", "stopped", "failed"].includes(state) && (
              <button type="button" className="rs-check" onClick={() => onCheck(i)}>
                {state === "failed" ? "Try again" : "Check this trial"}
              </button>
            )}
          </div>
        );
      })}
    </>
  );
}

export default Shortlist;
