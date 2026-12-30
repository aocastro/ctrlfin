"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Wallet, TrendingUp, Users, ArrowRight } from "lucide-react";

interface Family {
  id: string;
  name: string;
  description: string | null;
  members: Array<{
    user: {
      id: string;
      name: string | null;
      email: string;
    };
  }>;
  accounts: Array<{
    id: string;
    name: string;
    type: string;
    balance: string;
    color: string;
  }>;
}

export default function DashboardClient({ userId }: { userId: string }) {
  const [families, setFamilies] = useState<Family[]>([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    fetch("/api/families")
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load families");
        return res.json();
      })
      .then((data) => {
        setFamilies(Array.isArray(data) ? data : []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const totalBalance = (families ?? []).reduce(
    (sum, f) =>
      sum +
      (f.accounts ?? []).reduce((accSum, a) => accSum + Number(a.balance ?? 0 ?? 0), 0),
    0
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (families.length === 0) {
    return (
      <div className="px-4">
        <div
          className={cn(
            "rounded-2xl border p-8 text-center",
            "bg-white border-gray-200 shadow-sm",
            "dark:bg-gray-800 dark:border-gray-700"
          )}
        >
          <div className="w-16 h-16 bg-blue-50 dark:bg-blue-900/30 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Wallet className="w-8 h-8 text-blue-600 dark:text-blue-400" />
          </div>
          <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
            Bem-vindo ao CtrlFin!
          </h2>
          <p className="text-gray-500 dark:text-gray-400 mb-6 max-w-xs mx-auto">
            Crie sua primeira família para começar a controlar suas finanças
          </p>
          <button
            onClick={() => router.push("/family")}
            className="inline-flex items-center gap-2 bg-blue-600 text-white px-6 py-3 rounded-xl font-medium hover:bg-blue-700 active:scale-[0.98] transition-all shadow-sm shadow-blue-600/20"
          >
            <Plus className="w-5 h-5" />
            Criar Família
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="px-4 space-y-5">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          Dashboard
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
          Visão geral das suas finanças
        </p>
      </div>

      {/* Balance Card */}
      <div
        className={cn(
          "rounded-2xl p-5 text-white shadow-lg",
          "bg-gradient-to-br from-blue-600 to-indigo-600"
        )}
      >
        <div className="flex items-center gap-1.5 mb-1">
          <Wallet className="w-4 h-4 text-blue-200" />
          <p className="text-blue-100 text-sm font-medium">Saldo Total</p>
        </div>
        <p className="text-3xl font-bold tracking-tight mb-4">
          R${" "}
          {totalBalance.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
        </p>
        <div className="flex items-center gap-4 text-sm text-blue-100">
          <div className="flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" />
            <span>{families.length} família{families.length !== 1 ? "s" : ""}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>
              {(families ?? []).reduce((s, f) => s + (f.accounts?.length ?? 0), 0)} conta
              {(families ?? []).reduce((s, f) => s + (f.accounts?.length ?? 0), 0) !== 1 ? "s" : ""}
            </span>
          </div>
        </div>
      </div>

      {/* Families */}
      <div className="space-y-3">
        {(families ?? []).map((family) => (
          <div
            key={family.id}
            className={cn(
              "rounded-2xl border p-5 transition-colors",
              "bg-white border-gray-200 shadow-sm",
              "dark:bg-gray-800 dark:border-gray-700",
              "hover:border-blue-200 dark:hover:border-blue-800"
            )}
          >
            <div className="flex items-start justify-between mb-4">
              <div className="flex-1 min-w-0">
                <h3 className="text-base font-semibold text-gray-900 dark:text-white truncate">
                  {family.name}
                </h3>
                {family.description && (
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5 line-clamp-1">
                    {family.description}
                  </p>
                )}
              </div>
              <Link
                href={`/family?id=${family.id}`}
                className={cn(
                  "flex items-center gap-1 text-sm font-medium shrink-0 ml-3 pl-3",
                  "text-blue-600 hover:text-blue-700",
                  "dark:text-blue-400 dark:hover:text-blue-300"
                )}
              >
                Gerenciar
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-500 dark:text-gray-400">Membros</span>
                <span className="font-semibold text-gray-900 dark:text-white">
                  {(family.members ?? []).length}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-500 dark:text-gray-400">Contas</span>
                <span className="font-semibold text-gray-900 dark:text-white">
                  {(family.accounts ?? []).length}
                </span>
              </div>
              {(family.accounts ?? []).length > 0 && (
                <div
                  className={cn(
                    "pt-3 border-t space-y-2",
                    "border-gray-100 dark:border-gray-700"
                  )}
                >
                  {family.accounts.map((account) => (
                    <div
                      key={account.id}
                      className="flex items-center justify-between"
                    >
                      <div className="flex items-center gap-2.5">
                        <div
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: account.color ?? "#3b82f6" }}
                        />
                        <span className="text-sm text-gray-700 dark:text-gray-300 truncate">
                          {account.name}
                        </span>
                      </div>
                      <span className="text-sm font-medium text-gray-900 dark:text-white ml-2">
                        R${" "}
                        {Number(account.balance).toLocaleString("pt-BR", {
                          minimumFractionDigits: 2,
                        })}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-2 gap-3">
        <Link
          href="/transactions/new"
          className={cn(
            "flex flex-col items-center justify-center gap-2.5 p-5 rounded-2xl transition-all active:scale-[0.97]",
            "bg-white border border-gray-200 shadow-sm",
            "dark:bg-gray-800 dark:border-gray-700",
            "hover:border-blue-300 dark:hover:border-blue-700 hover:shadow-md"
          )}
        >
          <div className="w-10 h-10 bg-blue-50 dark:bg-blue-900/30 rounded-xl flex items-center justify-center">
            <Plus className="w-5 h-5 text-blue-600 dark:text-blue-400" />
          </div>
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
            Nova Transação
          </span>
        </Link>
        <Link
          href="/accounts"
          className={cn(
            "flex flex-col items-center justify-center gap-2.5 p-5 rounded-2xl transition-all active:scale-[0.97]",
            "bg-white border border-gray-200 shadow-sm",
            "dark:bg-gray-800 dark:border-gray-700",
            "hover:border-green-300 dark:hover:border-green-800 hover:shadow-md"
          )}
        >
          <div className="w-10 h-10 bg-green-50 dark:bg-green-900/30 rounded-xl flex items-center justify-center">
            <Wallet className="w-5 h-5 text-green-600 dark:text-green-400" />
          </div>
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
            Contas
          </span>
        </Link>
      </div>
    </div>
  );
}

/** Small inline cn to avoid circular deps in client components */
function cn(...classes: (string | undefined | false)[]) {
  return classes.filter(Boolean).join(" ");
}
