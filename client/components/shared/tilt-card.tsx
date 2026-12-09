"use client";

import React, { useState } from "react";

interface TiltCardProps {
  children: React.ReactNode;
  className?: string;
}

const SPRING_LEAVES = [
  { left: "10%", delay: "-0.4s", duration: "4.2s", color: "#10B981", size: "h-4 w-4" },
  { left: "26%", delay: "-2.1s", duration: "4.8s", color: "#22C55E", size: "h-3.5 w-3.5" },
  { left: "45%", delay: "-1.2s", duration: "4.4s", color: "#F59E0B", size: "h-4 w-4" },
  { left: "63%", delay: "-3.0s", duration: "5.0s", color: "#14B8A6", size: "h-3.5 w-3.5" },
  { left: "78%", delay: "-0.9s", duration: "4.1s", color: "#EC4899", size: "h-3.5 w-3.5" },
  { left: "90%", delay: "-2.6s", duration: "4.6s", color: "#10B981", size: "h-4 w-4" },
];

export function TiltCard({ children, className = "" }: TiltCardProps) {
  const [motion, setMotion] = useState({
    rotateX: 0,
    rotateY: 0,
    shiftX: 0,
    shiftY: 0,
    hovered: false,
  });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;

    setMotion({
      rotateY: nx * 14,
      rotateX: -ny * 12,
      shiftX: nx * 10,
      shiftY: ny * 8 - 4,
      hovered: true,
    });
  };

  const handleMouseLeave = () => {
    setMotion({
      rotateX: 0,
      rotateY: 0,
      shiftX: 0,
      shiftY: 0,
      hovered: false,
    });
  };

  return (
    <div style={{ perspective: "900px" }} className="h-full">
      <div
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={{
          transform: motion.hovered
            ? `rotateX(${motion.rotateX.toFixed(2)}deg) rotateY(${motion.rotateY.toFixed(2)}deg) translate3d(${motion.shiftX.toFixed(1)}px, ${motion.shiftY.toFixed(1)}px, 0) scale(1.015)`
            : "rotateX(0deg) rotateY(0deg) translate3d(0px, 0px, 0) scale(1)",
          transition: motion.hovered
            ? "transform 110ms ease-out, box-shadow 180ms ease-out"
            : "transform 420ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 260ms ease-out",
        }}
        className={`relative overflow-hidden h-full motion-reduce:!transform-none ${className}`}
      >
        {/* Continuous spring falling leaves overlay */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 z-0 overflow-hidden transition-opacity duration-300 ${
            motion.hovered ? "opacity-100" : "opacity-80"
          }`}
        >
          {SPRING_LEAVES.map((leaf, idx) => (
            <svg
              key={idx}
              viewBox="0 0 24 24"
              fill={leaf.color}
              style={{
                left: leaf.left,
                top: "0px",
                animationDelay: leaf.delay,
                animationDuration: leaf.duration,
              }}
              className={`sb-spring-leaf absolute ${leaf.size}`}
            >
              <path d="M17 8C8 10 5.9 16.17 3.82 21.34l1.89.66.95-2.3c.48.17.98.3 1.34.3C19 20 22 3 22 3c-1 2-8 2.25-13 3.25S2 11.5 2 13.5s1.75 3.75 1.75 3.75C7 8 17 8 17 8Z" />
            </svg>
          ))}
        </div>

        <div className="relative z-10">{children}</div>
      </div>
    </div>
  );
}
