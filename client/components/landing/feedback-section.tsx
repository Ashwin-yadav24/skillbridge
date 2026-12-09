"use client";

import React, { useEffect, useRef, useState } from "react";
import { useAuth, useUser } from "@clerk/nextjs";
import { CheckCircle2, Loader2, MessageSquareHeart, PartyPopper, Send, Star, AlertCircle } from "lucide-react";
import { feedbackApi, type FeedbackCategory } from "@/services/api-client";

const SPRING_LEAVES = [
  { left: "8%", delay: "-0.4s", duration: "4.6s", color: "#10B981", size: "h-4 w-4" },
  { left: "24%", delay: "-2.2s", duration: "5.2s", color: "#22C55E", size: "h-3.5 w-3.5" },
  { left: "46%", delay: "-1.1s", duration: "4.8s", color: "#F59E0B", size: "h-4 w-4" },
  { left: "68%", delay: "-3.1s", duration: "5.4s", color: "#14B8A6", size: "h-3.5 w-3.5" },
  { left: "86%", delay: "-0.8s", duration: "4.4s", color: "#EC4899", size: "h-3.5 w-3.5" },
];

const CONFETTI_PARTICLES = [
  { tx: "-140px", ty: "-130px", rot: "-240deg", color: "#0878F9", delay: "0s" },
  { tx: "-110px", ty: "-170px", rot: "180deg", color: "#F59E0B", delay: "0.03s" },
  { tx: "-75px", ty: "-190px", rot: "-320deg", color: "#10B981", delay: "0.05s" },
  { tx: "-35px", ty: "-205px", rot: "260deg", color: "#EC4899", delay: "0.02s" },
  { tx: "0px", ty: "-210px", rot: "-180deg", color: "#8B5CF6", delay: "0.04s" },
  { tx: "40px", ty: "-195px", rot: "300deg", color: "#0878F9", delay: "0.01s" },
  { tx: "80px", ty: "-180px", rot: "-260deg", color: "#F59E0B", delay: "0.06s" },
  { tx: "120px", ty: "-155px", rot: "220deg", color: "#10B981", delay: "0.03s" },
  { tx: "150px", ty: "-120px", rot: "-300deg", color: "#EF4444", delay: "0.05s" },
  { tx: "-130px", ty: "-80px", rot: "190deg", color: "#14B8A6", delay: "0.07s" },
  { tx: "-90px", ty: "-120px", rot: "-210deg", color: "#EC4899", delay: "0.08s" },
  { tx: "95px", ty: "-115px", rot: "250deg", color: "#8B5CF6", delay: "0.07s" },
  { tx: "135px", ty: "-75px", rot: "-195deg", color: "#F59E0B", delay: "0.09s" },
  { tx: "-55px", ty: "-145px", rot: "340deg", color: "#22C55E", delay: "0.04s" },
  { tx: "55px", ty: "-145px", rot: "-340deg", color: "#0878F9", delay: "0.05s" },
];

const CATEGORIES: FeedbackCategory[] = [
  "General Feedback",
  "Bug Report",
  "Feature Request",
  "Career Guidance",
  "UI / UX",
];

export function FeedbackSection() {
  const { getToken, isSignedIn } = useAuth();
  const { user } = useUser();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [category, setCategory] = useState<FeedbackCategory>("General Feedback");
  const [rating, setRating] = useState<number>(5);
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState(""); // honeypot

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showCelebration, setShowCelebration] = useState(false);
  const hasPrefilledRef = useRef(false);
  const celebrationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (celebrationTimerRef.current) clearTimeout(celebrationTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (user && !hasPrefilledRef.current) {
      hasPrefilledRef.current = true;
      if (user.fullName) setName(user.fullName);
      const primaryEmail = user.emailAddresses?.[0]?.emailAddress;
      if (primaryEmail) setEmail(primaryEmail);
    }
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setSuccessMsg(null);
    setErrorMsg(null);

    if (name.trim().length < 2) {
      setErrorMsg("Please enter your name (at least 2 characters).");
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }
    if (message.trim().length < 10) {
      setErrorMsg("Please write at least 10 characters in your feedback message.");
      return;
    }

    setIsSubmitting(true);
    try {
      const token = isSignedIn ? await getToken().catch(() => null) : null;
      const res = await feedbackApi.submit(
        {
          name: name.trim(),
          email: email.trim(),
          category,
          rating,
          message: message.trim(),
          website,
        },
        token
      );

      if (res.success && res.data?.emailStatus === "sent") {
        setSuccessMsg(
          res.message || "Thank you! Your feedback has been delivered to our team."
        );
        setMessage("");
        setRating(5);
        setShowCelebration(true);
        if (celebrationTimerRef.current) clearTimeout(celebrationTimerRef.current);
        celebrationTimerRef.current = setTimeout(() => setShowCelebration(false), 2200);
      } else {
        setErrorMsg(
          res.message ||
            "Your feedback could not be delivered right now. Please try again later."
        );
      }
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : "Unable to send feedback right now. Please try again later.";
      setErrorMsg(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section id="feedback" className="bg-[var(--sb-cream)] py-16 sm:py-20">
      <div className="max-w-3xl mx-auto px-4 sm:px-6">
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--sb-navy)]/25 bg-white px-3.5 py-1 text-xs font-bold text-[var(--sb-blue)] mb-3">
            <MessageSquareHeart className="h-3.5 w-3.5" />
            <span>Share Your Thoughts</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-[var(--sb-navy)]">
            Send Us <span className="underline-accent">Feedback</span>
          </h2>
          <p className="mt-3 text-sm sm:text-base text-[var(--sb-secondary-text)]">
            Help us improve SkillBridge AI. Every submission is delivered directly to our team.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="relative overflow-hidden rounded-2xl border-2 border-[var(--sb-navy)] bg-white p-6 sm:p-8 shadow-navy space-y-5"
        >
          {/* Continuous spring falling leaves */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden opacity-75">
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

          {/* Party popper blast overlay on successful submit */}
          {showCelebration && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-20 flex items-end justify-center pb-14 overflow-hidden"
            >
              <div className="relative flex items-center justify-center">
                <div className="rounded-full bg-amber-400/20 p-3 animate-ping absolute" />
                <div className="relative rounded-full border-2 border-[var(--sb-navy)] bg-amber-300 p-2.5 text-[var(--sb-navy)] shadow-navy-sm animate-bounce">
                  <PartyPopper className="h-6 w-6" />
                </div>
                {CONFETTI_PARTICLES.map((p, idx) => (
                  <span
                    key={idx}
                    style={
                      {
                        backgroundColor: p.color,
                        animationDelay: p.delay,
                        "--tx": p.tx,
                        "--ty": p.ty,
                        "--rot": p.rot,
                      } as React.CSSProperties
                    }
                    className="sb-confetti-piece absolute h-2.5 w-2.5 rounded-sm"
                  />
                ))}
              </div>
            </div>
          )}

          <div className="relative z-10 space-y-5">
          {/* Honeypot field hidden from real users */}
          <div className="hidden" aria-hidden="true">
            <label htmlFor="feedback-website">Website</label>
            <input
              id="feedback-website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="feedback-name"
                className="block text-xs font-bold uppercase tracking-wide text-[var(--sb-navy)] mb-1.5"
              >
                Your Name
              </label>
              <input
                id="feedback-name"
                type="text"
                required
                minLength={2}
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Aarav Sharma"
                disabled={isSubmitting}
                className="w-full rounded-xl border-2 border-[var(--sb-navy)]/30 bg-[var(--sb-cream)]/40 px-3.5 py-2.5 text-sm text-[var(--sb-navy)] placeholder:text-[var(--sb-secondary-text)] focus:border-[var(--sb-blue)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="feedback-email"
                className="block text-xs font-bold uppercase tracking-wide text-[var(--sb-navy)] mb-1.5"
              >
                Your Email
              </label>
              <input
                id="feedback-email"
                type="email"
                required
                maxLength={200}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                disabled={isSubmitting}
                className="w-full rounded-xl border-2 border-[var(--sb-navy)]/30 bg-[var(--sb-cream)]/40 px-3.5 py-2.5 text-sm text-[var(--sb-navy)] placeholder:text-[var(--sb-secondary-text)] focus:border-[var(--sb-blue)] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
            <div>
              <label
                htmlFor="feedback-category"
                className="block text-xs font-bold uppercase tracking-wide text-[var(--sb-navy)] mb-1.5"
              >
                Category
              </label>
              <select
                id="feedback-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as FeedbackCategory)}
                disabled={isSubmitting}
                className="w-full rounded-xl border-2 border-[var(--sb-navy)]/30 bg-[var(--sb-cream)]/40 px-3.5 py-2.5 text-sm text-[var(--sb-navy)] focus:border-[var(--sb-blue)] focus:outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-xs font-bold uppercase tracking-wide text-[var(--sb-navy)] mb-1.5">
                Rating
              </span>
              <div className="flex items-center gap-1.5 pt-1" role="radiogroup" aria-label="Rating">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => setRating(star)}
                    aria-label={`${star} star${star > 1 ? "s" : ""}`}
                    aria-checked={rating === star}
                    role="radio"
                    className="rounded-lg p-1 transition-transform hover:scale-110 focus:outline-none focus:ring-2 focus:ring-[var(--sb-blue)]"
                  >
                    <Star
                      className={`h-6 w-6 ${
                        star <= rating
                          ? "fill-amber-400 text-amber-500"
                          : "text-slate-300 dark:text-zinc-600"
                      }`}
                    />
                  </button>
                ))}
                <span className="ml-2 text-xs font-semibold text-[var(--sb-secondary-text)]">
                  {rating}/5
                </span>
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="feedback-message"
              className="block text-xs font-bold uppercase tracking-wide text-[var(--sb-navy)] mb-1.5"
            >
              Feedback Message
            </label>
            <textarea
              id="feedback-message"
              required
              minLength={10}
              maxLength={2000}
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Tell us what you liked, any bugs you found, or features you'd love to see..."
              disabled={isSubmitting}
              className="w-full rounded-xl border-2 border-[var(--sb-navy)]/30 bg-[var(--sb-cream)]/40 px-3.5 py-2.5 text-sm text-[var(--sb-navy)] placeholder:text-[var(--sb-secondary-text)] focus:border-[var(--sb-blue)] focus:outline-none resize-y"
            />
          </div>

          {successMsg && (
            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {errorMsg && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-800 dark:text-rose-300">
              <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
            <p className="text-xs text-[var(--sb-secondary-text)]">
              Your email is used only so we can reply to your feedback.
            </p>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-blue)] px-6 py-3 text-sm font-bold text-white shadow-navy-sm hover:bg-[var(--sb-blue-hover)] transition-colors disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Sending Feedback…</span>
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  <span>Submit Feedback</span>
                </>
              )}
            </button>
          </div>
          </div>
        </form>
      </div>
    </section>
  );
}
