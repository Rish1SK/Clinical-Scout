import { useEffect, useState } from "react";

const query = () => window.matchMedia?.("(prefers-reduced-motion: reduce)");

export default function useReducedMotion() {
  const [reduced, setReduced] = useState(() => Boolean(query()?.matches));
  useEffect(() => {
    const media = query();
    if (!media) return undefined;
    const onChange = () => setReduced(media.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);
  return reduced;
}
