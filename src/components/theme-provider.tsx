"use client";

import { useEffect, useState } from "react";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const root = document.documentElement;
    // Check localStorage first, then system preference
    const stored = localStorage.getItem("theme");
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const isDark = stored ? stored === "dark" : prefersDark;
    root.classList.toggle("dark", isDark);
  }, []);

  // Avoid flash / layout mismatch before hydration
  if (!mounted) {
    return <>{children}</>;
  }

  return <>{children}</>;
}
