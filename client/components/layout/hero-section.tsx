import Link from "next/link";
import { ArrowRight, Play } from "lucide-react";
import { HeroPreviewCard } from "./hero-preview-card";
import { HeroSnow } from "./hero-snow";

export function HeroSection() {
  return (
    <section className="relative overflow-hidden bg-[var(--sb-cream)]">
      <HeroSnow />
      <div className="relative z-10 max-w-7xl mx-auto px-6 py-20 lg:py-28">
        <div className="grid lg:grid-cols-2 gap-16 items-center">

          {/* ── Left copy ── */}
          <div className="flex flex-col gap-7">
            <div className="inline-flex w-fit items-center gap-2 rounded-full border-2 border-[var(--sb-navy)] bg-white px-4 py-1.5 text-xs font-bold shadow-navy-sm">
              <span className="h-2 w-2 rounded-full bg-[var(--sb-green)] animate-pulse" />
              AI-POWERED CAREER INTELLIGENCE
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-[3.4rem] font-extrabold leading-[1.1] tracking-tight text-[var(--sb-navy)]">
              Bridge Your{" "}
              <span className="text-[var(--sb-blue)]">Skills Gap.</span>
              <br />
              Build Your{" "}
              <span className="underline-accent">Future.</span>
            </h1>

            <p className="max-w-lg text-lg leading-relaxed text-[var(--sb-secondary-text)]">
              Discover your career potential with AI-powered resume analysis, occupational skill mapping
              and government-supported training opportunities — all in one platform.
            </p>

            <div className="flex flex-wrap gap-4">
              <Link
                href="/opportunities"
                className="inline-flex items-center gap-2 rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-blue)] px-7 py-3.5 text-sm font-bold text-white shadow-navy hover:bg-[var(--sb-blue-hover)] transition-colors"
              >
                Explore Opportunities
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/resume"
                className="inline-flex items-center gap-2 rounded-xl border-2 border-[var(--sb-navy)] bg-white px-7 py-3.5 text-sm font-bold text-[var(--sb-navy)] shadow-navy hover:bg-gray-50 transition-colors"
              >
                <Play className="h-4 w-4" />
                Analyze My Resume
              </Link>
            </div>

            {/* Trust signals */}
            <p className="text-xs text-[var(--sb-secondary-text)]">
              No credit card required · Resume data encrypted · Delete anytime
            </p>
          </div>

          {/* ── Right: 3D interactive browser mockup ── */}
          <HeroPreviewCard />
        </div>
      </div>
    </section>
  );
}
