"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useUser } from "@clerk/nextjs";
import Link from "next/link";
import {
  Sparkles,
  FileText,
  Compass,
  GraduationCap,
  Bot,
  ArrowRight,
  ArrowLeft,
  X,
  CheckCircle2,
} from "lucide-react";

const TOUR_STEPS = [
  {
    title: "1. Upload Your Resume",
    description:
      "Start on My Resume (/resume) by uploading a PDF or DOCX. Gemini extracts your skills, education, and experience privately.",
    href: "/resume",
    cta: "Go to My Resume",
    icon: FileText,
  },
  {
    title: "2. Analyze Your Skill Gap",
    description:
      "Pick a target role in Explore Opportunities (/opportunities) and run a deterministic Skill Analysis (/skill-analysis) to see matched, partial, and missing competencies.",
    href: "/skill-analysis",
    cta: "Open Skill Analysis",
    icon: Compass,
  },
  {
    title: "3. Courses & Official Portals",
    description:
      "Review course recommendations (/courses) and jump directly to Skill India Digital Hub, KaushalVerse NQR, or NSDC to check live availability.",
    href: "/courses",
    cta: "Browse Courses",
    icon: GraduationCap,
  },
  {
    title: "4. Career Roadmap & AI Assistant",
    description:
      "Generate a step-by-step Career Roadmap (/roadmap), ask questions in the RAG AI Assistant (/assistant), and track your growth in My Progress (/progress).",
    href: "/dashboard",
    cta: "Open Dashboard",
    icon: Bot,
  },
];

export function WelcomeTourModal() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user, isSignedIn, isLoaded } = useUser();

  const [open, setOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState<number>(-1); // -1 = Welcome pop-up, 0..3 = Tour steps

  useEffect(() => {
    if (!isLoaded || !isSignedIn || !user) return;
    const isWelcome = searchParams.get("welcome") === "1";
    if (!isWelcome) return;

    const storageKey = `sb-welcome-tour-${user.id}`;
    if (!localStorage.getItem(storageKey)) {
      setOpen(true);
      setStepIndex(-1);
    }
  }, [isLoaded, isSignedIn, user, searchParams]);

  function handleClose() {
    if (user) {
      localStorage.setItem(`sb-welcome-tour-${user.id}`, "1");
    }
    setOpen(false);
    if (searchParams.get("welcome") === "1") {
      router.replace("/", { scroll: false });
    }
  }

  if (!open) return null;

  const firstName =
    user?.firstName ??
    user?.fullName?.split(" ")[0] ??
    user?.emailAddresses?.[0]?.emailAddress?.split("@")[0] ??
    "there";

  const currentStep = stepIndex >= 0 ? TOUR_STEPS[stepIndex] : null;
  const StepIcon = currentStep?.icon ?? Sparkles;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-tour-title"
    >
      <div className="relative w-full max-w-lg rounded-2xl border-2 border-[var(--sb-navy)] bg-white p-6 sm:p-8 shadow-navy space-y-5">
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close welcome tour"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-[var(--sb-secondary-text)] hover:bg-gray-100 hover:text-[var(--sb-navy)]"
        >
          <X className="h-4 w-4" />
        </button>

        {stepIndex === -1 ? (
          <>
            <div className="inline-flex items-center gap-2 rounded-full border-2 border-[var(--sb-navy)] bg-[var(--sb-card)] px-3.5 py-1 text-xs font-bold text-[var(--sb-navy)]">
              <Sparkles className="h-3.5 w-3.5 text-[var(--sb-green)]" />
              WELCOME TO SKILLBRIDGE AI
            </div>

            <div>
              <h2
                id="welcome-tour-title"
                className="text-2xl font-extrabold text-[var(--sb-navy)]"
              >
                Welcome, {firstName}!
              </h2>
              <p className="mt-2 text-sm text-[var(--sb-secondary-text)] leading-relaxed">
                Your account is ready. Take a quick 30-second tour to see how
                SkillBridge AI helps you analyze your resume, close skill gaps,
                and explore verified government skilling portals.
              </p>
            </div>

            <div className="rounded-xl border border-gray-200 bg-[var(--sb-card)] p-4 space-y-2 text-xs text-[var(--sb-navy)]">
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="h-4 w-4 text-[var(--sb-green)] shrink-0" />
                AI Resume Parsing &amp; Skill Extraction
              </div>
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="h-4 w-4 text-[var(--sb-green)] shrink-0" />
                Deterministic Skill-Gap Analysis &amp; Course Matching
              </div>
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="h-4 w-4 text-[var(--sb-green)] shrink-0" />
                Personalized Roadmaps &amp; RAG Career Assistant
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={handleClose}
                className="rounded-xl border-2 border-[var(--sb-navy)]/30 px-4 py-2.5 text-xs font-bold text-[var(--sb-secondary-text)] hover:text-[var(--sb-navy)]"
              >
                Skip Tour
              </button>
              <button
                type="button"
                onClick={() => setStepIndex(0)}
                className="inline-flex items-center gap-2 rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-blue)] px-5 py-2.5 text-xs font-bold text-white shadow-navy-sm hover:bg-[var(--sb-blue-hover)]"
              >
                Start Quick Tour <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </>
        ) : (
          currentStep && (
            <>
              <div className="flex items-center justify-between pr-8">
                <span className="label-tech text-xs text-[var(--sb-blue)]">
                  TOUR STEP {stepIndex + 1} OF {TOUR_STEPS.length}
                </span>
                <div className="flex gap-1.5">
                  {TOUR_STEPS.map((_, idx) => (
                    <span
                      key={idx}
                      className={`h-1.5 w-5 rounded-full ${
                        idx <= stepIndex
                          ? "bg-[var(--sb-blue)]"
                          : "bg-gray-200"
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-card)] p-3 text-[var(--sb-blue)] shrink-0">
                  <StepIcon className="h-5 w-5" />
                </div>
                <div>
                  <h2
                    id="welcome-tour-title"
                    className="text-lg font-extrabold text-[var(--sb-navy)]"
                  >
                    {currentStep.title}
                  </h2>
                  <p className="mt-1.5 text-sm text-[var(--sb-secondary-text)] leading-relaxed">
                    {currentStep.description}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <Link
                  href={currentStep.href}
                  onClick={handleClose}
                  className="text-xs font-bold text-[var(--sb-blue)] hover:underline"
                >
                  {currentStep.cta} →
                </Link>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setStepIndex((s) => s - 1)}
                    className="inline-flex items-center gap-1 rounded-xl border-2 border-[var(--sb-navy)]/30 px-3 py-2 text-xs font-bold text-[var(--sb-navy)]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" /> Back
                  </button>

                  {stepIndex < TOUR_STEPS.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => setStepIndex((s) => s + 1)}
                      className="inline-flex items-center gap-1 rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-blue)] px-4 py-2 text-xs font-bold text-white shadow-navy-sm hover:bg-[var(--sb-blue-hover)]"
                    >
                      Next <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleClose}
                      className="inline-flex items-center gap-1 rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-green)] px-4 py-2 text-xs font-bold text-white shadow-navy-sm"
                    >
                      Finish Tour <CheckCircle2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </>
          )
        )}
      </div>
    </div>
  );
}
