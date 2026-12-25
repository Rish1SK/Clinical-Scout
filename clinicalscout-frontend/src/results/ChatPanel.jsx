import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import Typed from "./Typed";
import useFollowScroll from "./useFollowScroll";

const FALLBACK =
  "This sample case can only answer the suggested questions.";

// Message states: waiting, typing, done, cancelled (no reply arrived), cut (stopped halfway).
const ChatPanel = forwardRef(function ChatPanel({ answers, animate, onBusyChange }, ref) {
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const timer = useRef(null);
  const typedLength = useRef(0);
  const last = messages[messages.length - 1];
  const busy = last?.state === "waiting" || last?.state === "typing";
  const { panelRef, contentRef } = useFollowScroll(true);

  const patchLast = useCallback((change) => {
    setMessages((list) =>
      list.map((m, i) => (i === list.length - 1 ? { ...m, ...change(m) } : m))
    );
  }, []);

  const ask = useCallback(
    (question) => {
      const match = answers.find((a) => a.question === question);
      typedLength.current = 0;
      setMessages((list) => [
        ...list,
        { question, answer: match ? match.answer : FALLBACK, state: "waiting" },
      ]);
      timer.current = setTimeout(() => {
        patchLast(() => ({ state: animate ? "typing" : "done" }));
      }, 1500);
    },
    [answers, animate, patchLast]
  );

  const stop = useCallback(() => {
    clearTimeout(timer.current);
    patchLast((m) => {
      if (m.state === "waiting") return { state: "cancelled" };
      if (m.state === "typing") return { state: "cut", cutAt: typedLength.current };
      return {};
    });
  }, [patchLast]);

  const showAll = useCallback(() => {
    patchLast((m) => (m.state === "typing" ? { state: "done" } : {}));
  }, [patchLast]);

  useImperativeHandle(ref, () => ({ stop, showAll }), [stop, showAll]);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => onBusyChange(last?.state), [last?.state, onBusyChange]);

  const submit = (e) => {
    e.preventDefault();
    if (busy) {
      stop();
    } else if (draft.trim()) {
      ask(draft.trim());
      setDraft("");
    }
  };

  return (
    <>
      <div className="rs-log" ref={panelRef}>
        <div ref={contentRef}>
          <h2>Ask a follow-up</h2>
          <p className="rs-small">Answers use only your saved results and the trials' own text.</p>
          {messages.map((m, i) => (
            <div key={i}>
              <div className="rs-me">{m.question}</div>
              <div className="rs-reply">
                {m.state === "waiting" && (
                  <span className="rs-thinking">
                    <i className="rs-dot rs-pulse" />
                    Reading your saved results
                  </span>
                )}
                {(m.state === "typing" || m.state === "done") && (
                  <Typed
                    text={m.answer}
                    animate={m.state === "typing"}
                    onProgress={(n) => {
                      typedLength.current = n;
                    }}
                    onDone={() => patchLast(() => ({ state: "done" }))}
                  />
                )}
                {m.state === "cancelled" && <em>Stopped before a reply arrived.</em>}
                {m.state === "cut" && (
                  <>
                    {m.answer.slice(0, m.cutAt)}
                    <em>Stopped.</em>
                    <button
                      type="button"
                      onClick={() =>
                        setMessages((list) =>
                          list.map((x, j) => (j === i ? { ...x, state: "done" } : x))
                        )
                      }
                    >
                      Show the rest
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="rs-suggestions">
        {answers.map(({ question }) => (
          <button key={question} type="button" disabled={busy} onClick={() => ask(question)}>
            {question}
          </button>
        ))}
      </div>
      <form className="rs-ask" onSubmit={submit}>
        <label className="rs-hidden" htmlFor="rs-question">
          Your question
        </label>
        <input
          id="rs-question"
          autoComplete="off"
          placeholder="Ask about these trials"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <button type="submit">{busy ? "Stop" : "Send"}</button>
      </form>
    </>
  );
});

export default ChatPanel;
