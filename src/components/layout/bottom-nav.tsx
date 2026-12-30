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
  Settings 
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
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-gray-200 pb-safe">
      <div className="max-w-lg mx-auto">
        <div className="flex justify-around items-center h-16">
          {routes.map((route) => {
            const Icon = route.icon;
            const isActive = pathname === route.href;
            
            return (
              <Link
                key={route.href}
                href={route.href}
                className={cn(
                  "flex flex-col items-center justify-center flex-1 h-full touch-feedback",
                  isActive ? "text-blue-600" : "text-gray-500 hover:text-gray-700"
                )}
              >
                <Icon className="w-5 h-5 mb-1" />
                <span className="text-[10px] font-medium">{route.label}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
