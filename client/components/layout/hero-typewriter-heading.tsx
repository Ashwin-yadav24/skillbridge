"use client";

import { useEffect, useState } from "react";

const SEGMENTS = [
  { text: "Bridge Your ", className: "", start: 0 },
  { text: "Skills Gap.", className: "text-[var(--sb-blue)]", start: 12 },
  { text: "\n", className: "", start: 23 },
  { text: "Build Your ", className: "", start: 24 },
  { text: "Future.", className: "underline-accent", start: 35 },
];

const TOTAL_CHARS = SEGMENTS.reduce((sum, s) => sum + s.text.length, 0);

export function HeroTypewriterHeading() {
  const [visibleCount, setVisibleCount] = useState(0);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

    if (prefersReducedMotion) {
      const immediate = setTimeout(() => setVisibleCount(TOTAL_CHARS), 0);
      return () => clearTimeout(immediate);
    }

    let count = 0;
    const timer = setInterval(() => {
      count += 1;
      setVisibleCount(count);
      if (count >= TOTAL_CHARS) {
        clearInterval(timer);
      }
    }, 45);

    return () => clearInterval(timer);
  }, []);

  const isTyping = visibleCount < TOTAL_CHARS;

  return (
    <h1 className="relative text-4xl sm:text-5xl lg:text-[3.4rem] font-extrabold leading-[1.1] tracking-tight text-[var(--sb-navy)]">
      {/* Invisible placeholder prevents layout shift while typing */}
      <span aria-hidden="true" className="invisible select-none block">
        Bridge Your <span className="text-[var(--sb-blue)]">Skills Gap.</span>
        <br />
        Build Your <span className="underline-accent">Future.</span>
      </span>

      {/* Visible typed text */}
      <span className="absolute inset-0 block" aria-label="Bridge Your Skills Gap. Build Your Future.">
        {SEGMENTS.map((seg, idx) => {
          const countInSeg = Math.max(0, visibleCount - seg.start);
          if (countInSeg <= 0) return null;
          if (seg.text === "\n") return <br key={idx} />;
          return (
            <span key={idx} className={seg.className || undefined}>
              {seg.text.slice(0, countInSeg)}
            </span>
          );
        })}
        {isTyping && (
          <span
            aria-hidden="true"
            className="ml-0.5 inline-block h-[0.9em] w-[3px] translate-y-[0.08em] bg-[var(--sb-blue)] animate-pulse"
          />
        )}
      </span>
    </h1>
  );
}
