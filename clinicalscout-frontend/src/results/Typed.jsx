import { useEffect, useRef, useState } from "react";

// Characters per second for all generated text.
export const TYPING_SPEED = 100;

// Shows text character by character, then calls onDone once.
// With animate={false} the whole text is there from the start.
function Typed({ text, animate, delay = 0, onDone, onProgress }) {
  const [shown, setShown] = useState(animate ? 0 : text.length);
  const callbacks = useRef({});
  callbacks.current = { onDone, onProgress };

  useEffect(() => {
    if (!animate) return undefined;
    let frame;
    let last = null;
    let count = 0;
    const step = (now) => {
      // The cap stops a background tab from dumping all its text on return.
      if (last !== null) count += (Math.min(now - last, 100) / 1000) * TYPING_SPEED;
      last = now;
      const next = Math.min(Math.floor(count), text.length);
      setShown(next);
      callbacks.current.onProgress?.(next);
      if (next < text.length) frame = requestAnimationFrame(step);
      else callbacks.current.onDone?.();
    };
    const timer = setTimeout(() => {
      frame = requestAnimationFrame(step);
    }, delay);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [animate, text, delay]);

  if (!animate || shown >= text.length) return <span>{text}</span>;

  // Hidden from screen readers until complete, so they never hear it letter by letter.
  return (
    <span className="rs-typing" aria-hidden="true">
      {text.slice(0, shown)}
    </span>
  );
}

export default Typed;
