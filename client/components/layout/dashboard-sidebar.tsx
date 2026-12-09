"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  BrainCircuit,
  LayoutDashboard,
  Compass,
  FileText,
  BarChart3,
  GraduationCap,
  MapPin,
  Route,
  TrendingUp,
  Settings,
  ChevronLeft,
  ChevronRight,
  MessageSquareText,
  FolderGit2,
  X,
} from "lucide-react";

const navItems = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "AI Assistant", href: "/assistant", icon: MessageSquareText },
  { label: "Explore Opportunities", href: "/opportunities", icon: Compass },
  { label: "My Resume", href: "/resume", icon: FileText },
  { label: "Skill Analysis", href: "/skill-analysis", icon: BarChart3 },
  { label: "Recommended Courses", href: "/courses", icon: GraduationCap },
  { label: "Training Centres", href: "/centres", icon: MapPin },
  { label: "Career Roadmap", href: "/roadmap", icon: Route },
  { label: "My Progress", href: "/progress", icon: TrendingUp },
  { label: "My Projects", href: "/projects", icon: FolderGit2 },
  { label: "Settings", href: "/profile", icon: Settings },
];

interface DashboardSidebarProps {
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}

export function DashboardSidebar({
  mobileOpen = false,
  onMobileClose,
}: DashboardSidebarProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  return (
    <>
      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div
            aria-hidden="true"
            onClick={onMobileClose}
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r-2 border-[var(--sb-navy)] bg-white shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b-2 border-[var(--sb-navy)] px-4">
              <Link
                href="/"
                onClick={onMobileClose}
                className="flex items-center gap-2"
              >
                <BrainCircuit className="h-6 w-6 text-[var(--sb-blue)] shrink-0" />
                <span className="text-base font-extrabold text-[var(--sb-navy)]">
                  Skill<span className="text-[var(--sb-blue)]">Bridge</span>
                </span>
              </Link>
              <button
                type="button"
                onClick={onMobileClose}
                aria-label="Close navigation menu"
                className="rounded-lg border-2 border-[var(--sb-navy)] p-1.5 text-[var(--sb-navy)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto py-4">
              {navItems.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onMobileClose}
                    className={`mx-2 mb-0.5 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
                      active
                        ? "bg-[var(--sb-blue)] text-white"
                        : "text-[var(--sb-secondary-text)] hover:bg-[var(--sb-blue)]/5 hover:text-[var(--sb-navy)]"
                    }`}
                  >
                    <item.icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Desktop sidebar */}
      <aside
        className={`hidden md:flex flex-col border-r-2 border-[var(--sb-navy)] bg-white transition-all duration-200 ${collapsed ? "w-16" : "w-60"}`}
      >
      {/* Logo — links to main landing page */}
      <Link
        href="/"
        title="Go to main page"
        className={`flex items-center border-b-2 border-[var(--sb-navy)] h-16 px-4 hover:bg-[var(--sb-cream)] transition-colors ${collapsed ? "justify-center" : "gap-2"}`}
      >
        <BrainCircuit className="h-6 w-6 text-[var(--sb-blue)] shrink-0" />
        {!collapsed && (
          <span className="text-base font-extrabold text-[var(--sb-navy)]">
            Skill<span className="text-[var(--sb-blue)]">Bridge</span>
          </span>
        )}
      </Link>

      {/* Nav items */}
      <nav className="flex-1 py-4 overflow-y-auto">
        {navItems.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 mx-2 px-3 py-2.5 rounded-xl mb-0.5 transition-colors text-sm font-semibold
                ${active
                  ? "bg-[var(--sb-blue)] text-white"
                  : "text-[var(--sb-secondary-text)] hover:bg-[var(--sb-blue)]/5 hover:text-[var(--sb-navy)]"
                } ${collapsed ? "justify-center" : ""}`}
              title={collapsed ? item.label : undefined}
            >
              <item.icon className="h-4 w-4 shrink-0" />
              {!collapsed && <span>{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Collapse toggle */}
      <div className="border-t-2 border-[var(--sb-navy)] p-3">
        <button
          onClick={() => setCollapsed(!collapsed)}
          className={`flex items-center justify-center w-full rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-card)] p-2 hover:bg-gray-100 transition-colors ${collapsed ? "" : "gap-2"}`}
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4 text-[var(--sb-navy)]" />
          ) : (
            <>
              <ChevronLeft className="h-4 w-4 text-[var(--sb-navy)]" />
              <span className="text-xs font-semibold text-[var(--sb-navy)]">Collapse</span>
            </>
          )}
        </button>
      </div>
      </aside>
    </>
  );
}

