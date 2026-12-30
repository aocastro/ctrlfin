"use client";

import { useEffect } from "react";

export interface ThemeProviderProps {
  children: React.ReactNode;
  attribute?: "class" | "data-theme";
  defaultTheme?: "system" | "light" | "dark";
  enableSystem?: boolean;
  disableTransitionOnChange?: boolean;
}

export function ThemeProvider({
  children,
  attribute = "class",
  defaultTheme = "system",
  enableSystem = true,
}: ThemeProviderProps) {
  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia("(prefers-color-scheme: dark)");

    const applyTheme = () => {
      let stored: string | null = null;
      try {
        stored = localStorage.getItem("theme");
      } catch {}

      const resolved =
        stored === "dark" || stored === "light"
          ? stored
          : defaultTheme === "system" && enableSystem
            ? media.matches
              ? "dark"
              : "light"
            : defaultTheme === "dark"
              ? "dark"
              : "light";

      const isDark = resolved === "dark";
      if (attribute === "class") {
        root.classList.toggle("dark", isDark);
      } else {
        root.setAttribute(attribute, resolved);
      }
    };

    applyTheme();
    media.addEventListener("change", applyTheme);
    window.addEventListener("storage", applyTheme);
    return () => {
      media.removeEventListener("change", applyTheme);
      window.removeEventListener("storage", applyTheme);
    };
  }, [attribute, defaultTheme, enableSystem]);

  const themeScript = `(function(){try{var d=document.documentElement;var s=localStorage.getItem("theme");var m=window.matchMedia("(prefers-color-scheme: dark)").matches;var dark=s==="dark"||(s!=="light"&&${defaultTheme === "dark" ? "true" : defaultTheme === "system" && enableSystem ? "m" : "false"});if(${JSON.stringify(attribute)}==="class"){d.classList.toggle("dark",dark);}else{d.setAttribute(${JSON.stringify(attribute)},dark?"dark":"light");}}catch(e){}})();`;

  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      {children}
    </>
  );
}
