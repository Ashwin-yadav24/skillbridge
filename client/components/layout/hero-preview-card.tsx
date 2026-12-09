"use client";

import { useEffect, useRef, useState } from "react";

const SKILL_BARS = [
  { name: "React.js", pct: 92 },
  { name: "Node.js", pct: 85 },
  { name: "TypeScript", pct: 70 },
  { name: "MongoDB", pct: 45 },
];

const STAT_CARDS = [
  { label: "Skill Match", val: "78.5%", color: "text-[var(--sb-green)]" },
  { label: "Skills Found", val: "24", color: "text-[var(--sb-blue)]" },
  { label: "Gaps", val: "7", color: "text-[var(--sb-orange)]" },
];

export function HeroPreviewCard() {
  const containerRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const backLayerRef = useRef<HTMLDivElement>(null);
  const sheenRef = useRef<HTMLDivElement>(null);
  const hoveringRef = useRef(false);
  const targetRef = useRef({ rx: 0, ry: 0, sx: 50, sy: 50 });
  const currentRef = useRef({ rx: 0, ry: 0, sx: 50, sy: 50 });
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    let rafId = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const t = (now - start) / 1000;

      if (!hoveringRef.current) {
        // Gentle ambient 3D figure-8 float when idle
        targetRef.current.rx = Math.sin(t * 1.1) * 3.5;
        targetRef.current.ry = Math.cos(t * 0.85) * 4.5;
        targetRef.current.sx = 50 + Math.cos(t * 0.85) * 20;
        targetRef.current.sy = 50 + Math.sin(t * 1.1) * 15;
      }

      // Smooth damped interpolation (GSAP-like spring feel)
      const ease = hoveringRef.current ? 0.14 : 0.06;
      currentRef.current.rx += (targetRef.current.rx - currentRef.current.rx) * ease;
      currentRef.current.ry += (targetRef.current.ry - currentRef.current.ry) * ease;
      currentRef.current.sx += (targetRef.current.sx - currentRef.current.sx) * ease;
      currentRef.current.sy += (targetRef.current.sy - currentRef.current.sy) * ease;

      const { rx, ry, sx, sy } = currentRef.current;
      const floatY = hoveringRef.current ? -4 : Math.sin(t * 1.4) * 5;

      if (cardRef.current) {
        cardRef.current.style.transform = `perspective(1100px) translate3d(0, ${floatY.toFixed(
          2
        )}px, 0) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
      }

      if (backLayerRef.current) {
        backLayerRef.current.style.transform = `translate3d(${(-ry * 1.3).toFixed(
          2
        )}px, ${(rx * 1.3 + floatY * 0.4).toFixed(2)}px, -24px)`;
      }

      if (sheenRef.current) {
        sheenRef.current.style.background = `radial-gradient(circle at ${sx.toFixed(
          1
        )}% ${sy.toFixed(1)}%, rgba(59, 130, 246, 0.12), transparent 55%)`;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;

    hoveringRef.current = true;
    targetRef.current.ry = (px - 0.5) * 18; // -9deg to +9deg
    targetRef.current.rx = (0.5 - py) * 14; // -7deg to +7deg
    targetRef.current.sx = px * 100;
    targetRef.current.sy = py * 100;
  }

  function handlePointerLeave() {
    hoveringRef.current = false;
  }

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative lg:block [perspective:1100px]"
    >
      <div
        ref={cardRef}
        className="relative rounded-2xl border-2 border-[var(--sb-navy)] bg-white shadow-navy overflow-hidden will-change-transform [transform-style:preserve-3d]"
      >
        {/* Subtle interactive sheen */}
        <div
          ref={sheenRef}
          className="pointer-events-none absolute inset-0 z-10 transition-opacity duration-300"
        />

        {/* Chrome bar */}
        <div className="flex items-center gap-2 border-b-2 border-[var(--sb-navy)] bg-gray-50 px-4 py-2.5">
          <span className="h-3 w-3 rounded-full bg-[var(--sb-red)]" />
          <span className="h-3 w-3 rounded-full bg-[var(--sb-orange)]" />
          <span className="h-3 w-3 rounded-full bg-[var(--sb-green)]" />
          <span className="ml-3 label-tech text-[var(--sb-secondary-text)] text-[10px]">
            skillbridge_dashboard_v1.0
          </span>
        </div>

        {/* Mock content */}
        <div className="p-5 space-y-4">
          <p className="text-xs font-bold text-[var(--sb-navy)]">
            Skill Analysis — Full Stack Developer
          </p>

          {/* Stat cards with subtle 3D lift */}
          <div className="grid grid-cols-3 gap-2">
            {STAT_CARDS.map((s) => (
              <div
                key={s.label}
                className="rounded-lg border border-gray-200 bg-[var(--sb-card)] p-2.5 text-center transition-transform duration-300 hover:-translate-y-0.5"
              >
                <p className={`text-xl font-extrabold ${s.color}`}>{s.val}</p>
                <p className="label-tech text-[8px] text-[var(--sb-secondary-text)] mt-0.5">
                  {s.label}
                </p>
              </div>
            ))}
          </div>

          {/* Animated skill bars */}
          <div className="space-y-2">
            {SKILL_BARS.map((s, idx) => (
              <div key={s.name}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-semibold text-[var(--sb-navy)]">{s.name}</span>
                  <span className="text-[var(--sb-secondary-text)]">{s.pct}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-gray-100 overflow-hidden">
                  <div
                    className="h-1.5 rounded-full bg-[var(--sb-blue)] transition-all duration-1000 ease-out"
                    style={{
                      width: mounted ? `${s.pct}%` : "0%",
                      transitionDelay: `${150 + idx * 120}ms`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* AI card */}
          <div className="rounded-xl border-2 border-[var(--sb-purple)]/40 bg-[var(--sb-purple)]/5 p-3">
            <p className="label-tech text-[9px] text-[var(--sb-purple)] mb-1">
              AI Recommendation
            </p>
            <p className="text-xs text-[var(--sb-navy)] leading-relaxed">
              &ldquo;Consider a TypeScript + Node.js course to close your backend skill gap and reach 90%+ match.&rdquo;
            </p>
          </div>
        </div>
      </div>

      {/* Decorative parallax offset layer */}
      <div
        ref={backLayerRef}
        className="pointer-events-none absolute -z-10 inset-0 translate-x-3 translate-y-3 rounded-2xl border-2 border-[var(--sb-navy)] bg-[var(--sb-orange)]/20 will-change-transform"
      />
    </div>
  );
}
