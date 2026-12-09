"use client";

import Link from "next/link";
import {
  BrainCircuit,
  ExternalLink,
  Globe,
  Play,
  Smartphone,
} from "lucide-react";

const YEAR = 2026;

interface FooterLink {
  label: string;
  href: string;
  external?: boolean;
}

const FOOTER_COLUMNS: Array<{ heading: string; links: FooterLink[] }> = [
  {
    heading: "Platform",
    links: [
      { label: "Dashboard", href: "/dashboard" },
      { label: "Explore Opportunities", href: "/opportunities" },
      { label: "Resume Analysis", href: "/resume" },
      { label: "Skill Gap Analysis", href: "/skill-analysis" },
      { label: "AI Career Assistant", href: "/assistant" },
    ],
  },
  {
    heading: "Learning",
    links: [
      { label: "Training Courses", href: "/courses" },
      { label: "Training Centres", href: "/centres" },
      { label: "Career Roadmap", href: "/roadmap" },
      { label: "PMKVY Overview", href: "/#pmkvy" },
    ],
  },
  {
    heading: "Progress",
    links: [
      { label: "Learning Progress", href: "/progress" },
      { label: "Skill Tracker", href: "/progress/skills" },
      { label: "Course Tracker", href: "/progress/courses" },
      { label: "Practical Projects", href: "/projects" },
    ],
  },
  {
    heading: "Official & Help",
    links: [
      {
        label: "Skill India Digital Hub",
        href: "https://www.skillindiadigital.gov.in/",
        external: true,
      },
      {
        label: "KaushalVerse NQR",
        href: "https://kaushalverse.ncvet.gov.in/homepage/repository",
        external: true,
      },
      {
        label: "NSDC India",
        href: "https://nsdcindia.org/",
        external: true,
      },
      { label: "FAQs & Guide", href: "/#faq" },
      { label: "Send Feedback", href: "/#feedback" },
      { label: "Account Settings", href: "/profile" },
    ],
  },
];

const SOCIAL_LINKS: Array<{
  label: string;
  href: string;
  bg: string;
  icon: React.ReactNode;
}> = [
  {
    label: "GitHub",
    href: "https://github.com/Ashwin-yadav24/skillbridge",
    bg: "bg-zinc-800 hover:bg-zinc-700 text-white",
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
        <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
      </svg>
    ),
  },
  {
    label: "LinkedIn",
    href: "https://www.linkedin.com/",
    bg: "bg-[#0A66C2]/90 hover:bg-[#0A66C2] text-white",
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
        <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
      </svg>
    ),
  },
  {
    label: "YouTube",
    href: "https://www.youtube.com/",
    bg: "bg-[#FF0000]/90 hover:bg-[#FF0000] text-white",
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
        <path d="M21.58 7.19a2.75 2.75 0 0 0-1.94-1.95C17.93 4.75 12 4.75 12 4.75s-5.93 0-7.64.49A2.75 2.75 0 0 0 2.42 7.2 28.7 28.7 0 0 0 2 12a28.7 28.7 0 0 0 .42 4.81 2.75 2.75 0 0 0 1.94 1.95c1.71.49 7.64.49 7.64.49s5.93 0 7.64-.49a2.75 2.75 0 0 0 1.94-1.95A28.7 28.7 0 0 0 22 12a28.7 28.7 0 0 0-.42-4.81ZM10 15.17V8.83L15.5 12 10 15.17Z" />
      </svg>
    ),
  },
  {
    label: "Instagram",
    href: "https://www.instagram.com/_ashwinn20_/",
    bg: "bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
        <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
      </svg>
    ),
  },
  {
    label: "Skill India Portal",
    href: "https://www.skillindiadigital.gov.in/",
    bg: "bg-emerald-600/90 hover:bg-emerald-600 text-white",
    icon: <Globe className="h-4 w-4" />,
  },
];

export function Footer() {
  return (
    <footer className="relative overflow-hidden border-t-2 border-[#1E293B] bg-[#F8F5EC] text-[#1E293B] dark:border-white/10 dark:bg-[#0B0D12] dark:text-zinc-200">
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pt-12 sm:pt-16 pb-8 sm:pb-10">
        {/* Top 5-column layout */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-x-6 gap-y-8 sm:gap-10">
          {FOOTER_COLUMNS.map((col) => (
            <div key={col.heading}>
              <p className="text-xs font-semibold tracking-wide text-slate-500 dark:text-zinc-400 mb-4">
                {col.heading}
              </p>
              <ul className="space-y-2.5">
                {col.links.map((link) => (
                  <li key={link.label}>
                    {link.external ? (
                      <a
                        href={link.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1E293B]/85 hover:text-[#0878F9] dark:text-zinc-200 dark:hover:text-white transition-colors"
                      >
                        {link.label}
                        <ExternalLink className="h-3 w-3 text-slate-400 dark:text-zinc-500" />
                      </a>
                    ) : (
                      <Link
                        href={link.href}
                        className="text-sm font-medium text-[#1E293B]/85 hover:text-[#0878F9] dark:text-zinc-200 dark:hover:text-white transition-colors"
                      >
                        {link.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {/* Right column: App Badges + Copyright */}
          <div className="col-span-2 sm:col-span-2 lg:col-span-1 flex flex-col gap-3">
            <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:flex lg:flex-col gap-3">
              <div className="inline-flex items-center gap-3 rounded-xl border border-[#1E293B]/20 bg-white px-4 py-2.5 shadow-sm dark:border-white/15 dark:bg-white/[0.04] dark:shadow-none">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-400 via-sky-400 to-amber-400 text-[#0B0D12]">
                  <Play className="h-4 w-4 fill-current" />
                </div>
                <div className="leading-tight min-w-0">
                  <p className="text-[10px] text-slate-500 dark:text-zinc-400">Coming soon on</p>
                  <p className="text-sm font-bold text-[#1E293B] dark:text-white truncate">Google Play</p>
                </div>
              </div>

              <div className="inline-flex items-center gap-3 rounded-xl border border-[#1E293B]/20 bg-white px-4 py-2.5 shadow-sm dark:border-white/15 dark:bg-white/[0.04] dark:shadow-none">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1E293B] text-white dark:bg-white dark:text-[#0B0D12]">
                  <Smartphone className="h-4 w-4" />
                </div>
                <div className="leading-tight min-w-0">
                  <p className="text-[10px] text-slate-500 dark:text-zinc-400">Coming soon on</p>
                  <p className="text-sm font-bold text-[#1E293B] dark:text-white truncate">App Store</p>
                </div>
              </div>
            </div>

            <div className="pt-2 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1E293B] dark:text-zinc-300">
                <BrainCircuit className="h-3.5 w-3.5 text-[#0878F9] dark:text-[#23F7DD]" />
                <span>SkillBridge AI</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-500 leading-relaxed">
                Copyright &copy; {YEAR} SkillBridge AI. All rights reserved.
              </p>
              <p className="text-[10px] text-slate-500 dark:text-zinc-500 leading-relaxed">
                Demo &amp; guidance platform — verify official schemes on government portals.
              </p>
            </div>
          </div>
        </div>

        {/* Social icons + Legal links */}
        <div className="mt-12 flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            {SOCIAL_LINKS.map((s) => (
              <a
                key={s.label}
                href={s.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={s.label}
                title={s.label}
                className={`flex h-8 w-8 items-center justify-center rounded-full transition-transform hover:scale-110 ${s.bg}`}
              >
                <span aria-hidden="true">{s.icon}</span>
              </a>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-zinc-500">
            <Link href="/#faq" className="hover:text-[#1E293B] dark:hover:text-zinc-300 transition-colors">
              Privacy Policy
            </Link>
            <span>&middot;</span>
            <Link href="/#faq" className="hover:text-[#1E293B] dark:hover:text-zinc-300 transition-colors">
              Terms &amp; Conditions
            </Link>
            <span>&middot;</span>
            <Link href="/#faq" className="hover:text-[#1E293B] dark:hover:text-zinc-300 transition-colors">
              Data Protection
            </Link>
            <span>&middot;</span>
            <Link href="/opportunities" className="hover:text-[#1E293B] dark:hover:text-zinc-300 transition-colors">
              Official Portal Disclaimer
            </Link>
          </div>
        </div>
      </div>

      {/* Giant cropped watermark wordmark */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none overflow-hidden px-4 pt-2"
      >
        <p className="text-center font-extrabold tracking-tight leading-[0.78] text-[clamp(2.25rem,13vw,11.5rem)] text-[#1E293B]/[0.05] dark:text-white/[0.04] whitespace-nowrap">
          SkillBridge AI
        </p>
      </div>
    </footer>
  );
}
