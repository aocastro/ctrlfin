"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Receipt,
  DollarSign,
  BarChart3,
  Users,
} from "lucide-react";

const routes = [
  { href: "/dashboard", label: "Início", icon: LayoutDashboard },
  { href: "/transactions", label: "Transações", icon: Receipt },
  { href: "/accounts", label: "Contas", icon: DollarSign },
  { href: "/reports", label: "Relatórios", icon: BarChart3 },
  { href: "/family", label: "Família", icon: Users },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      className={cn(
        "fixed bottom-0 left-0 right-0 z-50 safe-bottom",
        "bg-white/90 backdrop-blur-md border-t",
        "border-gray-200",
        "dark:bg-gray-900/90 dark:border-gray-700"
      )}
    >
      <div className="max-w-lg mx-auto">
        <div className="flex justify-around items-center h-14">
          {routes.map((route) => {
            const Icon = route.icon;
            const isActive = pathname === route.href;

            return (
              <Link
                key={route.href}
                href={route.href}
                className={cn(
                  "flex flex-col items-center justify-center flex-1 h-full touch-feedback relative",
                  isActive
                    ? "text-blue-600 dark:text-blue-400"
                    : "text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300"
                )}
              >
                {isActive && (
                  <span className="absolute top-1.5 w-1 h-1 rounded-full bg-blue-600 dark:bg-blue-400" />
                )}
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium mt-0.5">{route.label}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
