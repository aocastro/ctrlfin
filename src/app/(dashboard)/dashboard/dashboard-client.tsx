"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  Wallet,
  TrendingUp,
  Users,
  ArrowRight,
  Tag,
  PiggyBank,
  FileSpreadsheet,
  Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface FamilyAccount {
  id: string;
  familyId?: string;
  name: string;
  type: string;
  balance: string | number;
  color: string | null;
}

interface Family {
  id: string;
  name: string;
  description: string | null;
  members?: Array<{
    user: {
      id: string;
      name: string | null;
      email: string;
    };
  }>;
  accounts?: FamilyAccount[];
  _count?: {
    accounts?: number;
    transactions?: number;
  };
}

function parseBalance(value: string | number | null | undefined): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

export default function DashboardClient({ userId: _userId }: { userId: string }) {
  const [families, setFamilies] = useState<Family[]>([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [seedFeedback, setSeedFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const router = useRouter();

  const handleImport2027 = async () => {
    setSeeding(true);
    setSeedFeedback(null);
    try {
      const res = await fetch("/api/families/seed-2027", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          families[0]?.id ? { familyId: families[0].id } : {}
        ),
      });
      const data = (await res.json().catch(() => ({}))) as {
        createdCount?: number;
        error?: string;
      };
      if (!res.ok) {
        setSeedFeedback({
          type: "error",
          text: data.error || "Não foi possível importar a Planilha 2027.",
        });
        return;
      }
      const count = data.createdCount ?? 0;
      setSeedFeedback({
        type: "success",
        text:
          count > 0
            ? `Planilha 2027 importada: ${count} lançamento(s) criado(s).`
            : "Planilha 2027 já está importada.",
      });
    } catch {
      setSeedFeedback({
        type: "error",
        text: "Erro de conexão ao importar Planilha 2027.",
      });
    } finally {
      setSeeding(false);
    }
  };

  useEffect(() => {
    let cancelled = false;

    const loadDashboard = async () => {
      try {
        const res = await fetch("/api/families");
        if (!res.ok) throw new Error("Failed to load families");
        const data = await res.json();
        const famList: Family[] = Array.isArray(data) ? data : [];

        const needsAccountsHydration =
          famList.length > 0 && famList.some((f) => !Array.isArray(f.accounts));

        if (needsAccountsHydration) {
          const accRes = await fetch("/api/accounts");
          if (accRes.ok) {
            const allAccounts: FamilyAccount[] = await accRes.json();
            if (Array.isArray(allAccounts)) {
              for (const fam of famList) {
                if (!Array.isArray(fam.accounts)) {
                  fam.accounts = allAccounts.filter((a) => a.familyId === fam.id);
                }
              }
            }
          }
        }

        if (!cancelled) {
          setFamilies(famList);
        }
      } catch {
        if (!cancelled) {
          setFamilies([]);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadDashboard();
    return () => {
      cancelled = true;
    };
  }, []);

  const totalBalance = families.reduce(
    (sum, f) =>
      sum +
      (Array.isArray(f.accounts) ? f.accounts : []).reduce(
        (accSum, a) => accSum + parseBalance(a.balance),
        0
      ),
    0
  );

  const totalAccounts = families.reduce(
    (sum, f) =>
      sum +
      (Array.isArray(f.accounts)
        ? f.accounts.length
        : f._count?.accounts ?? 0),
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
      <div className="px-4 space-y-5">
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
          {totalBalance.toLocaleString("pt-BR", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}
        </p>
        <div className="flex items-center gap-4 text-sm text-blue-100">
          <div className="flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" />
            <span>
              {families.length} {families.length === 1 ? "família" : "famílias"}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>
              {totalAccounts} {totalAccounts === 1 ? "conta" : "contas"}
            </span>
          </div>
        </div>
      </div>

      {/* Families */}
      <div className="space-y-3">
        {families.map((family) => {
          const familyAccounts = Array.isArray(family.accounts)
            ? family.accounts
            : [];
          const familyAccountCount = Array.isArray(family.accounts)
            ? family.accounts.length
            : family._count?.accounts ?? 0;

          return (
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
                    {familyAccountCount}
                  </span>
                </div>
                {familyAccounts.length > 0 && (
                  <div
                    className={cn(
                      "pt-3 border-t space-y-2",
                      "border-gray-100 dark:border-gray-700"
                    )}
                  >
                    {familyAccounts.map((account) => (
                      <div
                        key={account.id}
                        className="flex items-center justify-between"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: account.color ?? "#3b82f6" }}
                          />
                          <span className="text-sm text-gray-700 dark:text-gray-300 truncate">
                            {account.name}
                          </span>
                        </div>
                        <span className="text-sm font-medium text-gray-900 dark:text-white ml-2 shrink-0">
                          R${" "}
                          {parseBalance(account.balance).toLocaleString("pt-BR", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-2 gap-3">
        <Link
          href="/transactions/new"
          className={cn(
            "flex flex-col items-center justify-center gap-2.5 p-5 rounded-2xl transition-all active:scale-[0.97]",
            "bg-white border border-gray-200 shadow-sm text-gray-700",
            "dark:bg-gray-800 dark:border-gray-700 dark:text-gray-300",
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
            "bg-white border border-gray-200 shadow-sm text-gray-700",
            "dark:bg-gray-800 dark:border-gray-700 dark:text-gray-300",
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
        <Link
          href="/categories"
          className={cn(
            "flex flex-col items-center justify-center gap-2.5 p-5 rounded-2xl transition-all active:scale-[0.97]",
            "bg-white border border-gray-200 shadow-sm text-gray-700",
            "dark:bg-gray-800 dark:border-gray-700 dark:text-gray-300",
            "hover:border-purple-300 dark:hover:border-purple-700 hover:shadow-md"
          )}
        >
          <div className="w-10 h-10 bg-purple-50 dark:bg-purple-900/30 rounded-xl flex items-center justify-center">
            <Tag className="w-5 h-5 text-purple-600 dark:text-purple-400" />
          </div>
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
            Categorias
          </span>
        </Link>
        <Link
          href="/budgets"
          className={cn(
            "flex flex-col items-center justify-center gap-2.5 p-5 rounded-2xl transition-all active:scale-[0.97]",
            "bg-white border border-gray-200 shadow-sm text-gray-700",
            "dark:bg-gray-800 dark:border-gray-700 dark:text-gray-300",
            "hover:border-amber-300 dark:hover:border-amber-700 hover:shadow-md"
          )}
        >
          <div className="w-10 h-10 bg-amber-50 dark:bg-amber-900/30 rounded-xl flex items-center justify-center">
            <PiggyBank className="w-5 h-5 text-amber-600 dark:text-amber-400" />
          </div>
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
            Orçamentos
          </span>
        </Link>
      </div>

      {/* Import 2027 Spreadsheet */}
      <button
        type="button"
        onClick={() => void handleImport2027()}
        disabled={seeding}
        className={cn(
          "w-full flex items-center justify-center gap-2 py-3 px-4 rounded-2xl text-sm font-medium transition-all",
          "bg-indigo-50 border border-indigo-200 text-indigo-700 hover:bg-indigo-100",
          "dark:bg-indigo-900/25 dark:border-indigo-800 dark:text-indigo-300 dark:hover:bg-indigo-900/40",
          "disabled:opacity-50 disabled:cursor-not-allowed"
        )}
      >
        {seeding ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <FileSpreadsheet className="w-4 h-4" />
        )}
        Importar Planilha 2027
      </button>

      {seedFeedback && (
        <div
          role={seedFeedback.type === "error" ? "alert" : "status"}
          className={cn(
            "px-4 py-3 rounded-xl text-sm border",
            seedFeedback.type === "success"
              ? "bg-green-50 border-green-200 text-green-700 dark:bg-green-900/20 dark:border-green-800 dark:text-green-400"
              : "bg-red-50 border-red-200 text-red-700 dark:bg-red-900/20 dark:border-red-800 dark:text-red-400"
          )}
        >
          {seedFeedback.text}
        </div>
      )}
    </div>
  );
}
