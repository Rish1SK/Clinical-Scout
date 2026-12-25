import { useCallback, useEffect, useRef, useState } from "react";
import ChatPanel from "./ChatPanel";
import Shortlist from "./Shortlist";
import TrialDetail from "./TrialDetail";
import useFollowScroll from "./useFollowScroll";
import useReducedMotion from "./useReducedMotion";
import "./results.css";

const TABS = [
  ["shortlist", "Shortlist"],
  ["trial", "Trial"],
  ["chat", "Ask"],
];

function Placeholder({ text, lines = true }) {
  return (
    <div className="rs-wait">
      {text}
      {lines && (
        <>
          <i />
          <i />
          <i />
        </>
      )}
    </div>
  );
}

function TrialPanel({ problem, onRetry, trial, state, instant, animate, showAllSignal, onTypingChange }) {
  const [typing, setTyping] = useState(false);
  const { panelRef, contentRef, following, jumpToLatest } = useFollowScroll(typing);

  const handleTyping = useCallback(
    (value) => {
      setTyping(value);
      onTypingChange(value);
    },
    [onTypingChange]
  );

  // Only the sample case knows how many requirements there are before a check.
  const size = trial?.requirements ? `${trial.requirements.length} requirements` : "requirements";
  return (
    <div className="rs-scroll" ref={panelRef}>
      <div className="rs-inner" ref={contentRef}>
        {!trial && !problem && <Placeholder text="Your best match opens here." />}
        {problem && (
          <div role="alert">
            <h2>{problem.title}</h2>
            <p className="rs-summary">{problem.text}</p>
            {problem.retry && (
              <button type="button" onClick={onRetry}>
                Try again
              </button>
            )}
          </div>
        )}
        {trial && (
          <>
            <h2>{trial.title}</h2>
            <p className="rs-meta">
              {trial.label} · {trial.phase} · {trial.distance} ·{" "}
              {!trial.status || trial.status === "RECRUITING" ? "Recruiting" : "No longer recruiting"}
            </p>
            {trial.place && <p className="rs-meta">Nearest open site: {trial.place}</p>}
            {trial.ranking && <p className="rs-meta">{trial.ranking}.</p>}
            {trial.url && (
              <p className="rs-meta">
                <a href={trial.url} target="_blank" rel="noreferrer">
                  View on ClinicalTrials.gov
                </a>
              </p>
            )}
            {state === "checking" && <Placeholder text={`Checking its ${size}`} />}
            {state === "queued" && <Placeholder text={`Waiting to check its ${size}`} />}
            {(state === "unchecked" || state === "stopped") && (
              <Placeholder text="This trial has not been checked." lines={false} />
            )}
            {state === "failed" && (
              <Placeholder text={`This trial could not be checked. ${trial.problem}`} lines={false} />
            )}
            {state === "done" && (
              <TrialDetail
                trial={trial}
                instant={instant || !animate}
                showAllSignal={showAllSignal}
                onTypingChange={handleTyping}
              />
            )}
          </>
        )}
      </div>
      {typing && !following && (
        <button type="button" className="rs-jump" onClick={jumpToLatest}>
          Jump to latest
        </button>
      )}
    </div>
  );
}

// Shows a run, whether it is the sample or a live one. Without `answers` there is no chat panel.
function ResultsScreen({ run, stop, check, restart, restartLabel, onEdit, onExit, patient, answers, note }) {
  const [runId, setRunId] = useState(0);
  const [openIndex, setOpenIndex] = useState(null);
  const [tab, setTab] = useState("shortlist");
  const [trialTyping, setTrialTyping] = useState(false);
  const [chatState, setChatState] = useState();
  const [showAllSignal, setShowAllSignal] = useState(0);
  const [typeAnyway, setTypeAnyway] = useState(false);
  const chosen = useRef(false);
  const chat = useRef(null);
  // Trials whose text has already been typed. They open complete from then on.
  const typed = useRef(new Set());
  const reducedMotion = useReducedMotion();
  const animate = !reducedMotion || typeAnyway;

  const { ready, problem } = run;
  const openState = openIndex === null ? null : run.states[openIndex];

  // Open the best match as soon as the shortlist is complete.
  useEffect(() => {
    if (!ready || chosen.current) return;
    setOpenIndex(0);
    setTab("trial");
  }, [ready]);
  useEffect(() => {
    if (problem) setTab("trial");
  }, [problem]);

  // Remembered on leaving, so the first view still types.
  useEffect(() => {
    if (openState !== "done") return undefined;
    const seen = typed.current;
    return () => {
      seen.add(openIndex);
    };
  }, [openIndex, openState, runId]);

  const open = (index) => {
    chosen.current = true;
    setOpenIndex(index);
    setTab("trial");
  };
  const replay = () => {
    chosen.current = false;
    setOpenIndex(null);
    setTab("shortlist");
    setRunId((id) => id + 1);
    typed.current = new Set();
    restart();
  };
  const showAll = () => {
    setShowAllSignal((n) => n + 1);
    chat.current?.showAll();
  };
  // Text already on its way to the screen has been checked, so it is shown in full.
  const stopAll = () => {
    stop();
    setShowAllSignal((n) => n + 1);
    chat.current?.stop();
  };

  const chatBusy = chatState === "waiting" || chatState === "typing";
  const typing = trialTyping || chatState === "typing";
  const panel = (id) => `rs-panel rs-${id}${tab === id ? " rs-on" : ""}`;

  return (
    <div className="rs">
      <header className="rs-header">
        <div className="rs-top">
          <h1>ClinicalScout</h1>
          <p>{note}</p>
          <div className="rs-controls">
            <button type="button" onClick={stopAll} disabled={!(run.working || typing || chatBusy)}>
              Stop
            </button>
            <button type="button" onClick={showAll} disabled={!typing}>
              Show all
            </button>
            {restartLabel && (
              <button type="button" onClick={replay}>
                {restartLabel}
              </button>
            )}
            {onEdit && (
              <button type="button" onClick={onEdit}>
                Edit details
              </button>
            )}
            <button type="button" onClick={onExit}>
              New search
            </button>
          </div>
        </div>
        <div className="rs-status">
          <i className={`rs-dot ${run.working ? "rs-pulse" : "rs-idle"}`} />
          <span role="status">{run.status}</span>
          {!run.working && run.states.includes("stopped") && (
            <button type="button" onClick={() => check()}>
              Check the rest
            </button>
          )}
          {!animate && restartLabel && (
            <button
              type="button"
              onClick={() => {
                setTypeAnyway(true);
                replay();
              }}
            >
              Play typing anyway
            </button>
          )}
        </div>
      </header>
      <nav className="rs-tabs" aria-label="Panels">
        {TABS.filter(([id]) => id !== "chat" || answers).map(([id, label]) => (
          <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </nav>
      <main className={`rs-main${answers ? "" : " rs-no-chat"}`}>
        <section className={panel("shortlist")} aria-label="Shortlist">
          <Shortlist
            patient={patient}
            trials={run.trials}
            states={run.states}
            ready={ready}
            openIndex={openIndex}
            onOpen={open}
            onCheck={(i) => {
              open(i);
              check(i);
            }}
          />
        </section>
        <section className={panel("trial")} aria-label="Trial">
          <TrialPanel
            key={`${runId}-${openIndex}`}
            problem={problem}
            onRetry={replay}
            trial={openIndex === null ? null : run.trials[openIndex]}
            state={openState}
            instant={typed.current.has(openIndex)}
            animate={animate}
            showAllSignal={showAllSignal}
            onTypingChange={setTrialTyping}
          />
        </section>
        {answers && (
          <section className={panel("chat")} aria-label="Ask a follow-up">
            <ChatPanel
              key={runId}
              ref={chat}
              answers={answers}
              animate={animate}
              onBusyChange={setChatState}
            />
          </section>
        )}
      </main>
    </div>
  );
}

export default ResultsScreen;
