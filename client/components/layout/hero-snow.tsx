"use client";

import { useEffect, useRef } from "react";

interface Snowflake {
  x: number;
  y: number;
  r: number;
  speedY: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  opacity: number;
  palette: "blue" | "navy" | "orange";
}

export function HeroSnow() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const parent = canvas.parentElement;
    if (!parent) return;

    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let rafId = 0;
    const flakes: Snowflake[] = [];
    const COUNT = 64;

    const createFlake = (randomY: boolean): Snowflake => {
      const roll = Math.random();
      const palette: Snowflake["palette"] =
        roll < 0.5 ? "blue" : roll < 0.85 ? "navy" : "orange";
      return {
        x: Math.random() * Math.max(width, 1),
        y: randomY ? Math.random() * Math.max(height, 1) : -12 - Math.random() * 40,
        r: 2.2 + Math.random() * 2.8,
        speedY: 0.55 + Math.random() * 0.95,
        swayAmp: 0.4 + Math.random() * 0.7,
        swayFreq: 0.01 + Math.random() * 0.014,
        phase: Math.random() * Math.PI * 2,
        opacity: 0.45 + Math.random() * 0.4,
        palette,
      };
    };

    const resize = () => {
      const rect = parent.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (flakes.length === 0 && width > 0 && height > 0) {
        for (let i = 0; i < COUNT; i++) {
          flakes.push(createFlake(true));
        }
      }
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(parent);

    let frame = 0;
    const draw = () => {
      frame += 1;
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.y += f.speedY;
        f.x += Math.sin(frame * f.swayFreq + f.phase) * f.swayAmp;

        if (f.y - f.r > height) {
          flakes[i] = createFlake(false);
          continue;
        }
        if (f.x < -10) f.x = width + 10;
        if (f.x > width + 10) f.x = -10;

        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);

        if (f.palette === "blue") {
          ctx.fillStyle = `rgba(37, 99, 235, ${(f.opacity * 0.52).toFixed(3)})`;
          ctx.fill();
          ctx.strokeStyle = `rgba(30, 64, 175, ${(f.opacity * 0.35).toFixed(3)})`;
          ctx.lineWidth = 0.8;
          ctx.stroke();
        } else if (f.palette === "orange") {
          ctx.fillStyle = `rgba(249, 115, 22, ${(f.opacity * 0.45).toFixed(3)})`;
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(15, 23, 42, ${(f.opacity * 0.34).toFixed(3)})`;
          ctx.fill();
        }
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full z-0"
    />
  );
}
