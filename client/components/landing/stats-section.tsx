"use client";

import React, { useState } from "react";
import { landingStats } from "@/lib/mock-data";

interface StatCardProps {
  value: string;
  label: string;
  color: string;
}

function StatCard3D({ value, label, color }: StatCardProps) {
  const [tilt, setTilt] = useState({ rotateX: 0, rotateY: 0, hovered: false });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    // Subtle, natural tilt capped at ±9deg
    const rotateY = (x - 0.5) * 18;
    const rotateX = (0.5 - y) * 16;
    setTilt({ rotateX, rotateY, hovered: true });
  };

  const handleMouseLeave = () => {
    setTilt({ rotateX: 0, rotateY: 0, hovered: false });
  };

  return (
    <div style={{ perspective: "900px" }} className="h-full">
      <div
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={{
          transform: tilt.hovered
            ? `rotateX(${tilt.rotateX.toFixed(2)}deg) rotateY(${tilt.rotateY.toFixed(2)}deg) translateY(-5px) scale(1.02)`
            : "rotateX(0deg) rotateY(0deg) translateY(0px) scale(1)",
          transformStyle: "preserve-3d",
          transition: tilt.hovered
            ? "transform 120ms ease-out, box-shadow 200ms ease-out, border-color 200ms ease-out, background-color 200ms ease-out"
            : "transform 450ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 300ms ease-out, border-color 300ms ease-out, background-color 300ms ease-out",
        }}
        className={`relative rounded-xl border-2 p-5 text-center select-none motion-reduce:!transform-none ${
          tilt.hovered
            ? "border-white/40 bg-white/10 shadow-[0_14px_28px_rgba(0,0,0,0.38),0_5px_0_rgba(255,255,255,0.12)]"
            : "border-white/20 bg-white/5 shadow-[0_5px_0_rgba(255,255,255,0.08)]"
        }`}
      >
        <div style={{ transform: "translateZ(22px)" }}>
          <p className={`text-3xl font-extrabold ${color}`}>{value}</p>
        </div>
        <div style={{ transform: "translateZ(12px)" }}>
          <p className="label-tech text-white/60 mt-1">{label}</p>
        </div>
      </div>
    </div>
  );
}

export function StatsSection() {
  return (
    <section className="bg-[var(--sb-navy)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <p className="label-tech text-center text-[var(--sb-orange)] mb-8">Platform at a Glance</p>
        <div className="grid grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {landingStats.map((s) => (
            <StatCard3D key={s.label} value={s.value} label={s.label} color={s.color} />
          ))}
        </div>
        <p className="label-tech text-center text-white/30 mt-6">
          Sample figures for demonstration purposes only
        </p>
      </div>
    </section>
  );
}
