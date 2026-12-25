import { useCallback, useEffect, useRef, useState } from "react";
import { checkTrial, explain, findTrials } from "../api";
import { explainNoMatches, toCard, withCheck } from "./liveCase";

// The free model limits allow about two checks a minute, so only the best few are automatic.
export const AUTOMATIC_CHECKS = 5;

const EMPTY = { status: "Searching ClinicalTrials.gov", working: true, ready: false, states: [], trials: [], problem: null };

// Runs a real search, then checks trials one at a time.
// Trial states: queued, checking, done, unchecked, stopped, failed.
export default function useLiveRun(profile) {
  const [run, setRun] = useState(EMPTY);
  const current = useRef(EMPTY);
  const request = useRef(null);

  const update = useCallback((changes) => {
    current.current = { ...current.current, ...changes };
    setRun(current.current);
  }, []);
  const setState = useCallback(
    (index, state) => update({ states: current.current.states.map((s, i) => (i === index ? state : s)) }),
    [update]
  );

  const finish = useCallback(
    (before) => {
      const { states } = current.current;
      const done = states.filter((s) => s === "done").length;
      update({ working: false, status: `${before}${done} of ${states.length} trials checked` });
    },
    [update]
  );

  const checkQueue = useCallback(async () => {
    const mine = new AbortController();
    request.current = mine;
    update({ working: true });
    let index;
    while ((index = current.current.states.indexOf("queued")) >= 0) {
      setState(index, "checking");
      update({ status: `Reading the requirements of trial ${index + 1}. The free plan checks about two a minute` });
      try {
        const card = current.current.trials[index];
        const check = await checkTrial(card.id, profile, mine.signal);
        if (mine.signal.aborted) return;
        update({ trials: current.current.trials.map((t, i) => (i === index ? withCheck(t, check) : t)) });
        setState(index, "done");
      } catch (error) {
        if (mine.signal.aborted) return;
        setState(index, "failed");
        update({ trials: current.current.trials.map((t, i) => (i === index ? { ...t, problem: explain(error) } : t)) });
        if (["allowance_used", "model_unavailable", "backend_unreachable"].includes(error.code)) {
          // The next check would fail in the same way, so stop here and keep the rest for later.
          update({ states: current.current.states.map((s) => (s === "queued" ? "stopped" : s)) });
          finish(`${explain(error)} `);
          return;
        }
      }
    }
    finish("");
  }, [finish, profile, setState, update]);

  const start = useCallback(async () => {
    request.current?.abort();
    const mine = new AbortController();
    request.current = mine;
    update(EMPTY);
    try {
      const shortlist = await findTrials(profile, mine.signal);
      if (mine.signal.aborted) return;
      const trials = shortlist.result.trials.map(toCard);
      if (!trials.length) {
        const text = explainNoMatches(shortlist, profile.travel_miles);
        update({ working: false, status: "No matching trials", problem: { title: "No matching trials", text } });
        return;
      }
      update({
        ready: true,
        trials,
        states: trials.map((_, i) => (i < AUTOMATIC_CHECKS ? "queued" : "unchecked")),
      });
      checkQueue();
    } catch (error) {
      if (mine.signal.aborted) return;
      const text = explain(error);
      update({ working: false, status: "The search did not finish", problem: { title: "The search did not finish", text, retry: true } });
    }
  }, [checkQueue, profile, update]);

  const stop = useCallback(() => {
    const { working, ready, states } = current.current;
    if (!working) return;
    request.current.abort();
    if (!ready) {
      const problem = { title: "Search stopped", text: "Nothing was searched to the end.", retry: true };
      update({ working: false, status: "Search stopped", problem });
      return;
    }
    update({ states: states.map((s) => (s === "queued" || s === "checking" ? "stopped" : s)) });
    finish("Stopped. ");
  }, [finish, update]);

  // Checks one trial, or every trial that was stopped when no index is given.
  const check = useCallback(
    (index) => {
      const { states, working } = current.current;
      const wanted = (s, i) =>
        index === undefined ? s === "stopped" : i === index && ["unchecked", "stopped", "failed"].includes(s);
      update({ states: states.map((s, i) => (wanted(s, i) ? "queued" : s)) });
      if (!working) checkQueue();
    },
    [checkQueue, update]
  );

  useEffect(() => {
    // The delay lets React's development double mount cancel the first run before it uses any allowance.
    const timer = setTimeout(start, 0);
    return () => {
      clearTimeout(timer);
      request.current?.abort();
    };
  }, [start]);

  return { run, start, stop, check };
}
