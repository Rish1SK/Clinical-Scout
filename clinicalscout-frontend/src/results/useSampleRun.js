import { useCallback, useEffect, useRef, useState } from "react";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Plays a search and its trial checks with timers instead of a backend.
// Trial states: hidden, queued, checking, done, stopped.
export default function useSampleRun(trials) {
  const [run, setRun] = useState(null);
  const token = useRef(0);
  const current = useRef(null);

  const update = useCallback((changes) => {
    current.current = { ...current.current, ...changes };
    setRun(current.current);
  }, []);

  const setTrial = useCallback(
    (index, state) => {
      update({ states: current.current.states.map((s, i) => (i === index ? state : s)) });
    },
    [update]
  );

  const checkQueue = useCallback(async () => {
    token.current += 1;
    const mine = token.current;
    const wait = async (status, ms) => {
      update({ status });
      await sleep(ms);
      return mine === token.current;
    };
    const total = trials.length;
    update({ working: true });
    let index;
    while ((index = current.current.states.indexOf("queued")) >= 0) {
      const size = trials[index].requirements.length;
      setTrial(index, "checking");
      if (!(await wait(`Reading the ${size} requirements of trial ${index + 1} of ${total}`, 2300))) return;
      if (!(await wait("Checking each quote against the trial's own text", 1500))) return;
      setTrial(index, "done");
      if (current.current.states.includes("queued")) {
        if (!(await wait("Waiting for a free slot to check the next trial", 2600))) return;
      }
    }
    const done = current.current.states.filter((s) => s === "done").length;
    update({
      working: false,
      status: done === total ? `All ${total} trials checked` : `${done} of ${total} trials checked`,
    });
  }, [trials, setTrial, update]);

  const start = useCallback(async () => {
    token.current += 1;
    const mine = token.current;
    current.current = {
      status: "",
      working: true,
      ready: false,
      stopped: false,
      states: trials.map(() => "hidden"),
    };
    const wait = async (status, ms) => {
      update({ status });
      await sleep(ms);
      return mine === token.current;
    };
    if (!(await wait("Reading your description", 1300))) return;
    if (!(await wait("Searching trials near Chicago", 1700))) return;
    if (!(await wait("Ranking 43 trials by condition and distance", 1300))) return;
    for (let i = 0; i < trials.length; i += 1) {
      setTrial(i, "queued");
      if (!(await wait(`Adding trial ${i + 1} of ${trials.length} to your shortlist`, 380))) return;
    }
    update({ ready: true });
    checkQueue();
  }, [trials, checkQueue, setTrial, update]);

  const stop = useCallback(() => {
    const { working, ready, states } = current.current;
    if (!working) return;
    token.current += 1;
    if (!ready) {
      update({ working: false, stopped: true, status: "Search stopped. Press Replay to start again" });
      return;
    }
    const next = states.map((s) => (s === "queued" || s === "checking" ? "stopped" : s));
    const done = next.filter((s) => s === "done").length;
    update({
      working: false,
      states: next,
      status: `Stopped. ${done} of ${trials.length} trials checked`,
    });
  }, [trials, update]);

  // Checks one trial, or every stopped trial when no index is given.
  const check = useCallback(
    (index) => {
      const { states, working } = current.current;
      update({
        states: states.map((s, i) =>
          s === "stopped" && (index === undefined || i === index) ? "queued" : s
        ),
      });
      if (!working) checkQueue();
    },
    [checkQueue, update]
  );

  useEffect(() => {
    start();
    return () => {
      token.current += 1;
    };
  }, [start]);

  return { run, start, stop, check };
}
