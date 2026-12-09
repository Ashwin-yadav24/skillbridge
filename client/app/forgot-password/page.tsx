"use client";

import { useAuth, useSignIn } from "@clerk/nextjs";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BrainCircuit,
  ArrowLeft,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Mail,
  KeyRound,
  ShieldCheck,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

type ResetStep = "email" | "code" | "password" | "success";

function getPasswordStrength(pw: string): {
  score: number;
  label: string;
  color: string;
} {
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/[0-9]/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;

  if (score <= 1) return { score, label: "Weak", color: "bg-[var(--sb-red)]" };
  if (score === 2) return { score, label: "Fair", color: "bg-amber-500" };
  if (score === 3) return { score, label: "Good", color: "bg-[var(--sb-blue)]" };
  return { score, label: "Strong", color: "bg-[var(--sb-green)]" };
}

export default function ForgotPasswordPage() {
  const { isLoaded, isSignedIn } = useAuth();
  const { signIn } = useSignIn();
  const router = useRouter();

  const [step, setStep] = useState<ResetStep>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (isLoaded && isSignedIn && step !== "success") {
      router.replace("/");
    }
  }, [isLoaded, isSignedIn, step, router]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((c) => (c <= 1 ? 0 : c - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  /* ── Step 1: Request reset code via Clerk ────────────────────────────── */
  async function handleSendCode(e: React.FormEvent) {
    e.preventDefault();
    if (!signIn) return;

    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    setError("");
    setInfo("");
    setLoading(true);
    try {
      const { error: createErr } = await signIn.create({
        identifier: trimmedEmail,
      });

      if (createErr) {
        // Avoid user-enumeration: never confirm/deny whether an email exists
        if (createErr.code === "form_identifier_not_found") {
          setInfo(
            "If an account is registered with this email, a verification code has been sent."
          );
          setStep("code");
          setCooldown(60);
          return;
        }
        setError(createErr.longMessage ?? createErr.message ?? "Unable to initiate password reset.");
        return;
      }

      const { error: sendErr } = await signIn.resetPasswordEmailCode.sendCode();
      if (sendErr) {
        setError(sendErr.longMessage ?? sendErr.message ?? "Unable to send reset code. Please try again.");
        return;
      }

      setInfo("A verification code has been sent to your email.");
      setStep("code");
      setCooldown(60);
    } catch {
      setError("Unable to send reset code right now. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  /* ── Resend reset code with cooldown ─────────────────────────────────── */
  async function handleResendCode() {
    if (!signIn || cooldown > 0 || loading) return;
    setError("");
    setInfo("");
    setLoading(true);
    try {
      const { error: sendErr } = await signIn.resetPasswordEmailCode.sendCode();
      if (sendErr) {
        setError(sendErr.longMessage ?? sendErr.message ?? "Failed to resend code.");
        return;
      }
      setInfo("A new verification code has been sent.");
      setCooldown(60);
    } catch {
      setError("Failed to resend verification code.");
    } finally {
      setLoading(false);
    }
  }

  /* ── Step 2: Verify email code ───────────────────────────────────────── */
  async function handleVerifyCode(e: React.FormEvent) {
    e.preventDefault();
    if (!signIn) return;
    if (!code.trim()) {
      setError("Please enter the verification code.");
      return;
    }

    setError("");
    setInfo("");
    setLoading(true);
    try {
      const { error: verifyErr } = await signIn.resetPasswordEmailCode.verifyCode({
        code: code.trim(),
      });
      if (verifyErr) {
        setError(verifyErr.longMessage ?? verifyErr.message ?? "Invalid or expired verification code.");
        return;
      }

      if (signIn.status === "needs_new_password") {
        setStep("password");
      } else {
        setError("Verification could not be completed. Please request a new code.");
      }
    } catch {
      setError("Invalid or expired verification code.");
    } finally {
      setLoading(false);
    }
  }

  /* ── Step 3: Submit new password ─────────────────────────────────────── */
  async function handleSubmitPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!signIn) return;

    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setError("");
    setInfo("");
    setLoading(true);
    try {
      const { error: submitErr } = await signIn.resetPasswordEmailCode.submitPassword({
        password,
      });
      if (submitErr) {
        setError(submitErr.longMessage ?? submitErr.message ?? "Failed to update password.");
        return;
      }

      if (signIn.status === "complete") {
        await signIn.finalize();
      }
      setStep("success");
    } catch {
      setError("Unable to update password. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const strength = getPasswordStrength(password);

  return (
    <div className="min-h-screen bg-[var(--sb-cream)] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border-2 border-[var(--sb-navy)] rounded-2xl shadow-navy p-8 space-y-6">
        {/* Logo */}
        <div className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-9 h-9 bg-[var(--sb-blue)] rounded-xl flex items-center justify-center border-2 border-[var(--sb-navy)]">
              <BrainCircuit className="w-5 h-5 text-white" />
            </div>
            <span className="text-lg font-extrabold text-[var(--sb-navy)]">
              SkillBridge <span className="text-[var(--sb-blue)]">AI</span>
            </span>
          </Link>
          <Badge variant="outline" className="text-[10px] font-bold">
            PASSWORD RESET
          </Badge>
        </div>

        {/* Errors / Info */}
        {error && (
          <div className="flex items-start gap-2 px-4 py-3 bg-[var(--sb-red)]/10 border-2 border-[var(--sb-red)] rounded-xl">
            <AlertCircle className="w-4 h-4 text-[var(--sb-red)] shrink-0 mt-0.5" />
            <p className="text-xs text-[var(--sb-red)] font-medium">{error}</p>
          </div>
        )}
        {info && !error && (
          <div className="flex items-start gap-2 px-4 py-3 bg-[var(--sb-blue)]/10 border border-[var(--sb-blue)]/40 rounded-xl">
            <Mail className="w-4 h-4 text-[var(--sb-blue)] shrink-0 mt-0.5" />
            <p className="text-xs text-[var(--sb-navy)]">{info}</p>
          </div>
        )}

        {/* Step 1: Email */}
        {step === "email" && (
          <form onSubmit={handleSendCode} className="space-y-4">
            <div>
              <h1 className="text-2xl font-extrabold text-[var(--sb-navy)]">
                Forgot your password?
              </h1>
              <p className="text-sm text-[var(--sb-secondary-text)] mt-1">
                Enter your registered email address and we&apos;ll send you a verification code to reset your password.
              </p>
            </div>

            <div>
              <label htmlFor="reset-email" className="block text-sm font-semibold text-[var(--sb-navy)] mb-1.5">
                Email Address
              </label>
              <input
                id="reset-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                autoComplete="email"
                className="w-full px-4 py-2.5 border-2 border-[var(--sb-navy)] rounded-xl bg-[var(--sb-cream)] text-[var(--sb-navy)] placeholder:text-[var(--sb-secondary-text)] focus:outline-none focus:ring-2 focus:ring-[var(--sb-blue)] text-sm"
              />
            </div>

            <Button
              type="submit"
              disabled={loading || !signIn}
              className="w-full h-11 rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-blue)] text-white font-bold shadow-navy-sm hover:bg-[var(--sb-blue-hover)]"
            >
              {loading ? "Sending Reset Code…" : "Send Reset Code"}
              {!loading && <ArrowRight className="ml-2 h-4 w-4" />}
            </Button>
          </form>
        )}

        {/* Step 2: Verification Code */}
        {step === "code" && (
          <form onSubmit={handleVerifyCode} className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-card)] text-[var(--sb-blue)]">
                <KeyRound className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold text-[var(--sb-navy)]">
                  Enter verification code
                </h1>
                <p className="text-xs text-[var(--sb-secondary-text)]">
                  Check your inbox for the code sent to {email}.
                </p>
              </div>
            </div>

            <div>
              <label htmlFor="reset-code" className="block text-sm font-semibold text-[var(--sb-navy)] mb-1.5">
                Verification Code
              </label>
              <input
                id="reset-code"
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="123456"
                required
                maxLength={8}
                className="w-full px-4 py-3 border-2 border-[var(--sb-navy)] rounded-xl bg-[var(--sb-cream)] text-[var(--sb-navy)] text-center font-mono text-xl tracking-widest focus:outline-none focus:ring-2 focus:ring-[var(--sb-blue)]"
              />
            </div>

            <Button
              type="submit"
              disabled={loading || !signIn}
              className="w-full h-11 rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-blue)] text-white font-bold shadow-navy-sm hover:bg-[var(--sb-blue-hover)]"
            >
              {loading ? "Verifying Code…" : "Verify Code"}
              {!loading && <ArrowRight className="ml-2 h-4 w-4" />}
            </Button>

            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                onClick={handleResendCode}
                disabled={cooldown > 0 || loading}
                className="inline-flex items-center gap-1.5 font-bold text-[var(--sb-blue)] hover:underline disabled:opacity-50 disabled:no-underline"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setStep("email");
                  setError("");
                  setInfo("");
                }}
                className="text-[var(--sb-secondary-text)] hover:text-[var(--sb-navy)]"
              >
                Change email
              </button>
            </div>
          </form>
        )}

        {/* Step 3: New Password */}
        {step === "password" && (
          <form onSubmit={handleSubmitPassword} className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-card)] text-[var(--sb-green)]">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold text-[var(--sb-navy)]">
                  Set new password
                </h1>
                <p className="text-xs text-[var(--sb-secondary-text)]">
                  Choose a strong password of at least 8 characters.
                </p>
              </div>
            </div>

            <div>
              <label htmlFor="new-password" className="block text-sm font-semibold text-[var(--sb-navy)] mb-1.5">
                New Password
              </label>
              <div className="relative">
                <input
                  id="new-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  className="w-full px-4 py-2.5 pr-11 border-2 border-[var(--sb-navy)] rounded-xl bg-[var(--sb-cream)] text-[var(--sb-navy)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--sb-blue)]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label="Toggle new password visibility"
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--sb-secondary-text)] hover:text-[var(--sb-navy)]"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {password.length > 0 && (
                <div className="mt-2 space-y-1">
                  <div className="flex gap-1">
                    {[1, 2, 3, 4].map((lvl) => (
                      <span
                        key={lvl}
                        className={`h-1.5 flex-1 rounded-full ${
                          lvl <= strength.score ? strength.color : "bg-gray-200"
                        }`}
                      />
                    ))}
                  </div>
                  <p className="text-[11px] text-[var(--sb-secondary-text)]">
                    Strength: <span className="font-bold text-[var(--sb-navy)]">{strength.label}</span> — use 8+ chars with uppercase, numbers, and symbols.
                  </p>
                </div>
              )}
            </div>

            <div>
              <label htmlFor="confirm-password" className="block text-sm font-semibold text-[var(--sb-navy)] mb-1.5">
                Confirm New Password
              </label>
              <div className="relative">
                <input
                  id="confirm-password"
                  type={showConfirm ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat new password"
                  required
                  autoComplete="new-password"
                  className="w-full px-4 py-2.5 pr-11 border-2 border-[var(--sb-navy)] rounded-xl bg-[var(--sb-cream)] text-[var(--sb-navy)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--sb-blue)]"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  aria-label="Toggle confirm password visibility"
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--sb-secondary-text)] hover:text-[var(--sb-navy)]"
                >
                  {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              disabled={loading || !signIn}
              className="w-full h-11 rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-blue)] text-white font-bold shadow-navy-sm hover:bg-[var(--sb-blue-hover)]"
            >
              {loading ? "Updating Password…" : "Reset Password"}
              {!loading && <ArrowRight className="ml-2 h-4 w-4" />}
            </Button>
          </form>
        )}

        {/* Step 4: Success */}
        {step === "success" && (
          <div className="text-center space-y-4 py-2">
            <div className="w-12 h-12 rounded-2xl bg-[var(--sb-green)]/15 border-2 border-[var(--sb-green)] flex items-center justify-center mx-auto text-[var(--sb-green)]">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-[var(--sb-navy)]">
                Password updated!
              </h1>
              <p className="text-sm text-[var(--sb-secondary-text)] mt-1">
                Your password has been reset securely. You can now continue to SkillBridge AI.
              </p>
            </div>
            <Button
              type="button"
              onClick={() => router.push("/")}
              className="w-full h-11 rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-blue)] text-white font-bold shadow-navy-sm hover:bg-[var(--sb-blue-hover)]"
            >
              Continue to Main Page <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </div>
        )}

        <div className="pt-2 border-t border-gray-200 text-center">
          <Link
            href="/sign-in"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--sb-secondary-text)] hover:text-[var(--sb-navy)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
