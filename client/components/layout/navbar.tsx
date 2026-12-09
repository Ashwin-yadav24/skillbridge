"use client";

import Link from "next/link";
import { useState } from "react";
import {
  BookOpen,
  BrainCircuit,
  Compass,
  GraduationCap,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Menu,
  User,
  X,
  Zap,
} from "lucide-react";
import { useAuth, useUser, SignOutButton } from "@clerk/nextjs";
import { ThemeToggle } from "@/components/shared/theme-toggle";

const navLinks = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutGrid },
  { label: "Opportunities", href: "/opportunities", icon: Compass },
  { label: "Courses", href: "/courses", icon: BookOpen },
  { label: "Skill Gap", href: "/skill-analysis", icon: Zap },
  { label: "PMKVY", href: "/#pmkvy", icon: GraduationCap },
];

export function Navbar() {
  const [open, setOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const { isSignedIn, isLoaded } = useAuth();
  const { user } = useUser();

  const initials = user?.fullName
    ? user.fullName
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : user?.emailAddresses?.[0]?.emailAddress?.slice(0, 2).toUpperCase() ?? "U";

  return (
    <header className="sticky top-3 z-50 mx-auto w-full max-w-6xl px-3 sm:px-6">
      <div className="flex h-14 items-center justify-between rounded-full border border-slate-200/90 bg-white/90 px-4 sm:px-5 shadow-[0_8px_30px_rgba(15,23,42,0.08)] backdrop-blur-md dark:border-white/15 dark:bg-[#141920]/90 dark:shadow-[0_8px_30px_rgba(0,0,0,0.45)]">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2 shrink-0">
          <BrainCircuit className="h-6 w-6 text-[var(--sb-blue)]" />
          <span className="text-base sm:text-lg font-extrabold tracking-tight text-[var(--sb-navy)]">
            Skill<span className="text-[var(--sb-blue)]">Bridge</span> AI
          </span>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden lg:flex items-center gap-5">
          {navLinks.map((l) => (
            <Link
              key={l.label}
              href={l.href}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--sb-secondary-text)] hover:text-[var(--sb-navy)] transition-colors"
            >
              <l.icon className="h-3.5 w-3.5 opacity-75" />
              <span>{l.label}</span>
            </Link>
          ))}
        </nav>

        {/* Desktop auth area */}
        <div className="hidden lg:flex items-center gap-2.5">
          <ThemeToggle />
          {!isLoaded ? (
            <div className="h-8 w-8 rounded-full bg-gray-200 dark:bg-white/10 animate-pulse" />
          ) : isSignedIn ? (
            /* ── Signed-in state ── */
            <div className="relative">
              <button
                type="button"
                onClick={() => setUserMenuOpen(!userMenuOpen)}
                aria-label="Open account menu"
                className="flex items-center gap-2 rounded-full border border-slate-200 bg-[var(--sb-cream)]/80 p-1 pr-3 hover:border-[var(--sb-navy)]/40 dark:border-white/15 dark:bg-white/5 transition-colors"
              >
                {user?.imageUrl ? (
                  <img
                    src={user.imageUrl}
                    alt={user.fullName ?? "User"}
                    className="h-7 w-7 rounded-full object-cover"
                  />
                ) : (
                  <div className="h-7 w-7 rounded-full bg-[var(--sb-blue)] flex items-center justify-center">
                    <span className="text-xs font-bold text-white">{initials}</span>
                  </div>
                )}
                <span className="text-xs font-semibold text-[var(--sb-navy)] max-w-[90px] truncate">
                  {user?.firstName ?? user?.emailAddresses?.[0]?.emailAddress?.split("@")[0]}
                </span>
              </button>

              {/* Dropdown */}
              {userMenuOpen && (
                <div className="absolute right-0 top-full mt-2 w-52 rounded-2xl border border-slate-200 bg-white shadow-lg dark:border-white/15 dark:bg-[#1C252E] z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-gray-100 dark:border-white/10">
                    <p className="text-xs font-semibold text-[var(--sb-navy)] truncate">
                      {user?.fullName ?? "User"}
                    </p>
                    <p className="text-xs text-[var(--sb-secondary-text)] truncate">
                      {user?.emailAddresses?.[0]?.emailAddress}
                    </p>
                  </div>
                  <Link
                    href="/dashboard"
                    onClick={() => setUserMenuOpen(false)}
                    className="flex items-center gap-2 px-4 py-2.5 text-sm text-[var(--sb-navy)] hover:bg-[var(--sb-cream)] dark:hover:bg-white/5 transition-colors"
                  >
                    <LayoutDashboard className="w-4 h-4" />
                    Dashboard
                  </Link>
                  <Link
                    href="/profile"
                    onClick={() => setUserMenuOpen(false)}
                    className="flex items-center gap-2 px-4 py-2.5 text-sm text-[var(--sb-navy)] hover:bg-[var(--sb-cream)] dark:hover:bg-white/5 transition-colors"
                  >
                    <User className="w-4 h-4" />
                    My Profile
                  </Link>
                  <div className="border-t border-gray-100 dark:border-white/10">
                    <SignOutButton redirectUrl="/">
                      <button className="flex items-center gap-2 w-full px-4 py-2.5 text-sm text-[var(--sb-red)] hover:bg-[var(--sb-red)]/5 transition-colors">
                        <LogOut className="w-4 h-4" />
                        Sign Out
                      </button>
                    </SignOutButton>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* ── Signed-out state ── */
            <>
              <Link
                href="/sign-in"
                className="px-3 py-1.5 text-xs font-semibold text-[var(--sb-secondary-text)] hover:text-[var(--sb-navy)] transition-colors"
              >
                Login
              </Link>
              <Link
                href="/sign-up"
                className="inline-flex items-center rounded-full bg-[var(--sb-blue)] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[var(--sb-blue-hover)] transition-colors"
              >
                Get Started
              </Link>
            </>
          )}
        </div>

        {/* Mobile / Tablet toggle */}
        <div className="lg:hidden flex items-center gap-2">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setOpen(!open)}
            className="p-2 rounded-full border border-slate-200 dark:border-white/15 text-[var(--sb-navy)]"
            aria-label="Toggle menu"
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile / Tablet menu */}
      {open && (
        <div className="lg:hidden mt-2 rounded-2xl border border-slate-200/90 bg-white/95 p-4 shadow-lg backdrop-blur-md dark:border-white/15 dark:bg-[#141920]/95 flex flex-col gap-3">
          {navLinks.map((l) => (
            <Link
              key={l.label}
              href={l.href}
              onClick={() => setOpen(false)}
              className="inline-flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-sm font-medium text-[var(--sb-secondary-text)] hover:bg-[var(--sb-cream)] hover:text-[var(--sb-navy)] dark:hover:bg-white/5 transition-colors"
            >
              <l.icon className="h-4 w-4" />
              <span>{l.label}</span>
            </Link>
          ))}
          <div className="flex flex-col gap-2 pt-2 border-t border-gray-200 dark:border-white/10">
            {isSignedIn ? (
              <>
                <Link
                  href="/dashboard"
                  onClick={() => setOpen(false)}
                  className="px-2.5 py-1 text-sm font-semibold text-[var(--sb-navy)]"
                >
                  Dashboard
                </Link>
                <Link
                  href="/profile"
                  onClick={() => setOpen(false)}
                  className="px-2.5 py-1 text-sm font-semibold text-[var(--sb-navy)]"
                >
                  My Profile
                </Link>
                <SignOutButton redirectUrl="/">
                  <button className="px-2.5 py-1 text-left text-sm font-semibold text-[var(--sb-red)]">
                    Sign Out
                  </button>
                </SignOutButton>
              </>
            ) : (
              <>
                <Link
                  href="/sign-in"
                  onClick={() => setOpen(false)}
                  className="px-2.5 py-1 text-sm font-semibold text-[var(--sb-navy)]"
                >
                  Login
                </Link>
                <Link
                  href="/sign-up"
                  onClick={() => setOpen(false)}
                  className="inline-flex justify-center rounded-full bg-[var(--sb-blue)] px-5 py-2 text-sm font-semibold text-white"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
