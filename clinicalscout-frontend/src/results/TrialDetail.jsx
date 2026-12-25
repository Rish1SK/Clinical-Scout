import { useEffect, useRef, useState } from "react";
import Typed from "./Typed";
import VerdictBar from "./VerdictBar";
import { VERDICT_LABELS, VERDICT_ORDER, describeCounts, overallResult } from "./verdicts";

const ICONS = {
  met: "M5 10.5l3.5 3.5L15 6.5",
  not_met: "M6 6l8 8M14 6l-8 8",
  unknown: "M7.3 7.6a2.8 2.8 0 1 1 3.9 2.6c-.8.4-1.2.8-1.2 1.8M10 14.6v.1",
};

function Verdict({ verdict }) {
  return (
    <div className={`rs-verdict rs-verdict-${verdict}`}>
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <circle cx="10" cy="10" r="9" />
        <path d={ICONS[verdict]} />
      </svg>
      {VERDICT_LABELS[verdict]}
    </div>
  );
}

// A checked trial. Its text is typed one piece at a time, from top to bottom.
// Pieces are numbered in reading order, and `piece` is the one being typed.
function TrialDetail({ trial, instant, showAllSignal, onTypingChange }) {
  const [piece, setPiece] = useState(instant ? Infinity : 0);
  const [openGroups, setOpenGroups] = useState({
    not_met: true,
    unknown: true,
    met: !instant,
  });
  const firstSignal = useRef(showAllSignal);

  const groups = VERDICT_ORDER.map((verdict) => ({
    verdict,
    rows: trial.requirements.filter((r) => r.verdict === verdict),
  })).filter((group) => group.rows.length > 0);
  const lists = [
    { title: "Questions for your doctor", items: trial.questions },
    { title: "Records to bring", items: trial.records },
  ];
  const total =
    1 + trial.requirements.length + trial.questions.length + trial.records.length;
  const typing = piece < total;

  useEffect(() => {
    if (showAllSignal !== firstSignal.current) setPiece(Infinity);
  }, [showAllSignal]);

  useEffect(() => {
    onTypingChange(typing);
    // Met requirements fold away once everything has been typed.
    if (!typing) setOpenGroups((open) => ({ ...open, met: false }));
    return () => onTypingChange(false);
  }, [typing, onTypingChange]);

  const typed = (index, text, delay) => (
    <Typed text={text} animate={index >= piece} delay={delay} onDone={() => setPiece(index + 1)} />
  );

  let next = 1;
  return (
    <>
      <div className="rs-result">
        <div>
          <strong>{overallResult(trial)}</strong>
          <span>{describeCounts(trial)}</span>
        </div>
        <VerdictBar trial={trial} />
      </div>
      <p className="rs-summary">{typed(0, trial.summary)}</p>

      {groups.map(({ verdict, rows }) => {
        const first = next;
        next += rows.length;
        if (first > piece) return null;
        return (
          <details
            key={verdict}
            className="rs-group"
            open={groups.length === 1 || openGroups[verdict]}
            onToggle={(e) => {
              const { open } = e.currentTarget;
              setOpenGroups((groupsOpen) => ({ ...groupsOpen, [verdict]: open }));
            }}
          >
            <summary>
              {VERDICT_LABELS[verdict]} ({rows.length})
            </summary>
            {rows.map((row, i) => {
              const index = first + i;
              if (index > piece) return null;
              return (
                <div key={index} className="rs-req">
                  <Verdict verdict={verdict} />
                  <div>
                    <h3>{row.requirement}</h3>
                    <p className="rs-small">{row.type} · the trial's exact words:</p>
                    <blockquote>"{row.quote}"</blockquote>
                    <p>{typed(index, row.explanation, 320)}</p>
                    {index < piece && (
                      <>
                        <p className="rs-small">Your information used: {row.patientFact}</p>
                        {row.settles && (
                          <p>
                            <b>What would settle it:</b> {row.settles}
                          </p>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </details>
        );
      })}

      {lists.map(({ title, items }) => {
        const first = next;
        next += items.length;
        if (first > piece) return null;
        return (
          <section key={title} className="rs-items">
            <h3>{title}</h3>
            <ul>
              {items.map((item, i) =>
                first + i > piece ? null : (
                  <li key={first + i}>{typed(first + i, item, i === 0 ? 250 : 0)}</li>
                )
              )}
            </ul>
          </section>
        );
      })}
    </>
  );
}

export default TrialDetail;
