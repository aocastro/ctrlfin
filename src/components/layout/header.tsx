"use client";

import { useSession, signOut } from "next-auth/react";
import { Menu, LogOut, User } from "lucide-react";
import { useState } from "react";
import Link from "next/link";
import { BottomNav } from "./bottom-nav";
import { cn } from "@/lib/utils";

export function Header() {
  const { data: session } = useSession();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <>
      <header
        className={cn(
          "sticky top-0 z-40 backdrop-blur-md border-b",
          "bg-white/80 border-gray-200",
          "dark:bg-gray-900/80 dark:border-gray-700"
        )}
      >
        <div className="px-4 h-14 flex items-center justify-between max-w-lg mx-auto">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-blue-600 rounded-xl flex items-center justify-center shadow-sm shadow-blue-600/20">
              <span className="text-white font-bold text-sm">CF</span>
            </div>
            <span className="font-bold text-lg text-gray-900 dark:text-white tracking-tight">
              CtrlFin
            </span>
          </Link>

          <div className="relative">
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className={cn(
                "p-2.5 rounded-xl transition-colors touch-feedback",
                "text-gray-700 hover:bg-gray-100 active:bg-gray-200",
                "dark:text-gray-300 dark:hover:bg-gray-800 dark:active:bg-gray-700"
              )}
              aria-label="Menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            {menuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setMenuOpen(false)}
                />
                <div
                  className={cn(
                    "absolute right-0 mt-2 w-52 rounded-xl shadow-xl border py-1.5 z-50 animate-fade-in",
                    "bg-white border-gray-200",
                    "dark:bg-gray-800 dark:border-gray-700"
                  )}
                >
                  <div
                    className={cn(
                      "px-4 py-3 border-b",
                      "border-gray-100",
                      "dark:border-gray-700"
                    )}
                  >
                    <p
                      className={cn(
                        "text-sm font-medium truncate",
                        "text-gray-900",
                        "dark:text-white"
                      )}
                    >
                      {session?.user?.name}
                    </p>
                    <p
                      className={cn(
                        "text-xs truncate mt-0.5",
                        "text-gray-500",
                        "dark:text-gray-400"
                      )}
                    >
                      {session?.user?.email}
                    </p>
                  </div>
                  <Link
                    href="/profile"
                    onClick={() => setMenuOpen(false)}
                    className={cn(
                      "flex items-center gap-2.5 px-4 py-2.5 text-sm transition-colors",
                      "text-gray-700 hover:bg-gray-50",
                      "dark:text-gray-300 dark:hover:bg-gray-700"
                    )}
                  >
                    <User className="w-4 h-4" />
                    Perfil
                  </Link>
                  <button
                    onClick={() => {
                      signOut();
                      setMenuOpen(false);
                    }}
                    className={cn(
                      "w-full flex items-center gap-2.5 px-4 py-2.5 text-sm transition-colors",
                      "text-red-600 hover:bg-red-50",
                      "dark:text-red-400 dark:hover:bg-red-900/20"
                    )}
                  >
                    <LogOut className="w-4 h-4" />
                    Sair
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>
      <BottomNav />
    </>
  );
}
