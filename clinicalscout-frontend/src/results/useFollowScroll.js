import { useCallback, useEffect, useRef, useState } from "react";

// Keeps a scrolling panel at its newest text, until the reader scrolls up.
export default function useFollowScroll(active) {
  const panelRef = useRef(null);
  const contentRef = useRef(null);
  const activeRef = useRef(active);
  const followRef = useRef(true);
  const [following, setFollowing] = useState(true);
  activeRef.current = active;

  const setFollow = useCallback((value) => {
    followRef.current = value;
    setFollowing(value);
  }, []);

  const jumpToLatest = useCallback(() => {
    setFollow(true);
    panelRef.current.scrollTop = panelRef.current.scrollHeight;
  }, [setFollow]);

  useEffect(() => {
    const panel = panelRef.current;
    let lastTop = panel.scrollTop;
    const onScroll = () => {
      const top = panel.scrollTop;
      const atBottom = panel.scrollHeight - top - panel.clientHeight < 50;
      if (atBottom) setFollow(true);
      else if (top < lastTop - 2) setFollow(false);
      lastTop = top;
    };
    panel.addEventListener("scroll", onScroll);

    let observer;
    if (window.ResizeObserver) {
      observer = new ResizeObserver(() => {
        if (activeRef.current && followRef.current) panel.scrollTop = panel.scrollHeight;
      });
      observer.observe(contentRef.current);
      observer.observe(panel);
    }
    return () => {
      panel.removeEventListener("scroll", onScroll);
      observer?.disconnect();
    };
  }, [setFollow]);

  return { panelRef, contentRef, following, jumpToLatest };
}
