"use client";

import { AuthenticateWithRedirectCallback, useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * SSO Callback — handles OAuth redirect completions (Google, GitHub, etc.)
 * Clerk processes the token and redirects to / on success without
 * leaving the SkillBridge AI domain.
 */
export default function SSOCallbackPage() {
  const { isLoaded, isSignedIn } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (isLoaded && isSignedIn) {
      router.replace("/");
    }
  }, [isLoaded, isSignedIn, router]);

  return (
    <div className="min-h-screen bg-[var(--sb-cream)] flex items-center justify-center">
      <div className="text-center">
        <div className="w-10 h-10 border-4 border-[var(--sb-blue)]/30 border-t-[var(--sb-blue)] rounded-full animate-spin mx-auto mb-4" />
        <p className="text-sm text-[var(--sb-secondary-text)]">Completing sign-in…</p>
      </div>
      <AuthenticateWithRedirectCallback
        signInUrl="/sign-in"
        signUpUrl="/sign-up"
        signInForceRedirectUrl="/"
        signUpForceRedirectUrl="/?welcome=1"
        signInFallbackRedirectUrl="/"
        signUpFallbackRedirectUrl="/?welcome=1"
        continueSignUpUrl="/sign-up"
      />
    </div>
  );
}
