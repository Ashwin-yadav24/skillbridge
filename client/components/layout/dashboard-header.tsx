"use client";

import { ArrowLeft, Bell, Menu, LogOut, User, Check } from "lucide-react";
import { useUser, useAuth, SignOutButton } from "@clerk/nextjs";
import { useState, useEffect } from "react";
import Link from "next/link";
import { notificationsApi, type ApiNotification } from "@/services/api-client";
import { ThemeToggle } from "@/components/shared/theme-toggle";

interface DashboardHeaderProps {
  onMenuClick?: () => void;
  title?: string;
}

export function DashboardHeader({ onMenuClick, title }: DashboardHeaderProps) {
  const { user, isLoaded } = useUser();
  const { getToken } = useAuth();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<ApiNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    getToken()
      .then((tok) => {
        if (!tok) return;
        return notificationsApi.list(tok).then((r) => {
          setNotifications(r.data ?? []);
          setUnreadCount(r.unreadCount ?? 0);
        });
      })
      .catch(() => {});
  }, [getToken]);

  async function handleMarkRead(id: string) {
    const tok = await getToken();
    if (!tok) return;
    await notificationsApi.markRead(tok, id);
    setNotifications((prev) =>
      prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
    );
    setUnreadCount((c) => Math.max(0, c - 1));
  }

  async function handleMarkAllRead() {
    const tok = await getToken();
    if (!tok) return;
    await notificationsApi.markAllRead(tok);
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
  }

  const initials = user?.fullName
    ? user.fullName.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
    : user?.emailAddresses?.[0]?.emailAddress?.slice(0, 2).toUpperCase() ?? "U";

  const displayName = user?.firstName
    ?? user?.emailAddresses?.[0]?.emailAddress?.split("@")[0]
    ?? "User";

  return (
    <header className="h-16 border-b-2 border-[var(--sb-navy)] bg-white flex items-center justify-between px-4 md:px-6 shrink-0">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onMenuClick}
          className="md:hidden p-2 rounded-lg border-2 border-[var(--sb-navy)] text-[var(--sb-navy)]"
          aria-label="Open menu"
        >
          <Menu className="h-4 w-4" />
        </button>
        <Link
          href="/"
          title="Back to main page"
          className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-card)] px-3 py-1.5 text-xs font-bold text-[var(--sb-navy)] hover:bg-gray-100 transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Main Page</span>
        </Link>
        {title && (
          <h2 className="text-base font-bold text-[var(--sb-navy)] hidden sm:block">{title}</h2>
        )}
      </div>

      <div className="flex items-center gap-3">
        <ThemeToggle />
        {/* Notifications */}
        <div className="relative">
          <button
            onClick={() => setNotifOpen((v) => !v)}
            className="relative p-2 rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-card)] hover:bg-gray-100 transition-colors"
            aria-label="Notifications"
          >
            <Bell className="h-4 w-4 text-[var(--sb-navy)]" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-full bg-[var(--sb-orange)] text-[10px] font-bold text-white flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 top-full mt-2 w-80 bg-white border-2 border-[var(--sb-navy)] rounded-xl shadow-navy-sm z-50 overflow-hidden">
              <div className="px-4 py-2.5 border-b border-gray-100 flex items-center justify-between">
                <span className="text-xs font-extrabold text-[var(--sb-navy)]">
                  Notifications ({unreadCount} unread)
                </span>
                {unreadCount > 0 && (
                  <button
                    onClick={handleMarkAllRead}
                    className="text-[11px] font-bold text-[var(--sb-blue)] hover:underline"
                  >
                    Mark all read
                  </button>
                )}
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-gray-100">
                {notifications.length === 0 ? (
                  <p className="p-4 text-xs text-gray-500 text-center">
                    No notifications yet.
                  </p>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n._id}
                      className={`p-3 text-xs space-y-1 ${n.isRead ? "bg-white" : "bg-[var(--sb-blue)]/5"}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={n.link ?? "/progress"}
                          onClick={() => setNotifOpen(false)}
                          className="font-bold text-[var(--sb-navy)] hover:underline"
                        >
                          {n.title}
                        </Link>
                        {!n.isRead && (
                          <button
                            onClick={() => handleMarkRead(n._id)}
                            title="Mark as read"
                            className="p-0.5 text-[var(--sb-blue)] hover:bg-blue-100 rounded"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="text-[var(--sb-secondary-text)]">{n.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User avatar + dropdown */}
        <div className="relative">
          <button
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="flex items-center gap-2 rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-card)] px-3 py-1.5 hover:bg-gray-50 transition-colors"
          >
            {!isLoaded ? (
              <div className="h-7 w-7 rounded-full bg-gray-200 animate-pulse" />
            ) : user?.imageUrl ? (
              <img
                src={user.imageUrl}
                alt={user.fullName ?? "User"}
                className="h-7 w-7 rounded-full object-cover border border-[var(--sb-navy)]"
              />
            ) : (
              <div className="h-7 w-7 rounded-full bg-[var(--sb-blue)] flex items-center justify-center">
                <span className="text-xs font-bold text-white">{initials}</span>
              </div>
            )}
            <span className="text-sm font-semibold text-[var(--sb-navy)] hidden sm:block">
              {displayName}
            </span>
          </button>

          {dropdownOpen && (
            <div className="absolute right-0 top-full mt-2 w-52 bg-white border-2 border-[var(--sb-navy)] rounded-xl shadow-navy-sm z-50 overflow-hidden">
              <div className="px-4 py-3 border-b border-gray-100">
                <p className="text-xs font-semibold text-[var(--sb-navy)] truncate">{user?.fullName ?? displayName}</p>
                <p className="text-xs text-[var(--sb-secondary-text)] truncate">
                  {user?.emailAddresses?.[0]?.emailAddress}
                </p>
              </div>
              <Link
                href="/profile"
                onClick={() => setDropdownOpen(false)}
                className="flex items-center gap-2 px-4 py-2.5 text-sm text-[var(--sb-navy)] hover:bg-[var(--sb-cream)] transition-colors"
              >
                <User className="w-4 h-4" />
                My Profile
              </Link>
              <div className="border-t border-gray-100">
                <SignOutButton redirectUrl="/">
                  <button
                    onClick={() => setDropdownOpen(false)}
                    className="flex items-center gap-2 w-full px-4 py-2.5 text-sm text-[var(--sb-red)] hover:bg-[var(--sb-red)]/5 transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign Out
                  </button>
                </SignOutButton>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
