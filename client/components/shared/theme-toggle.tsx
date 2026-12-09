"use client";

import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTheme } from "./theme-provider";

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className="h-9 w-9 rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-card)] text-[var(--sb-navy)] hover:bg-[var(--sb-orange)]/15 hover:text-[var(--sb-orange)] transition-colors cursor-pointer"
    >
      {isDark ? (
        <Sun className="h-4 w-4 text-[var(--sb-orange)]" />
      ) : (
        <Moon className="h-4 w-4 text-[var(--sb-navy)]" />
      )}
    </Button>
  );
}
