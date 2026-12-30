"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  BarChart3,
  Download,
  TrendingUp,
  TrendingDown,
  Calendar,
  ArrowLeft,
  Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface ReportData {
  totalIncome: number;
  totalExpense: number;
  byCategory: Record<string, number>;
  transactions: any[];
}

export default function ReportsClient() {
  const [report, setReport] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [month, setMonth] = useState(
    new Date().toISOString().slice(0, 7)
  );

  useEffect(() => {
    generateReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const generateReport = async () => {
    setGenerating(true);
    try {
      const res = await fetch(`/api/reports/monthly?month=${month}`);
      const data = await res.json();
      setReport(data);
    } finally {
      setLoading(false);
      setGenerating(false);
    }
  };

  const exportCSV = () => {
    if (!report?.transactions) return;
    const headers = ["Descrição", "Tipo", "Valor", "Status", "Data", "Categoria", "Conta"];
    const rows = report.transactions.map((t: any) => [
      t.description,
      t.type,
      t.amount,
      t.status,
      new Date(t.dueDate).toLocaleDateString("pt-BR"),
      t.category?.name || "",
      t.account?.name || "",
    ]);
    const csv = [headers, ...rows].map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `relatorio-${month}.csv`;
    a.click();
  };

  const monthLabel = new Date(`${month}-01`).toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
  });

  return (
    <div className="px-4 space-y-4">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link
          href="/dashboard"
          className={cn(
            "p-2 rounded-xl transition-colors shrink-0",
            "text-gray-500 hover:bg-gray-100",
            "dark:text-gray-400 dark:hover:bg-gray-800"
          )}
          aria-label="Voltar"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-gray-900 dark:text-white truncate">
            Relatórios
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 capitalize">
            {monthLabel}
          </p>
        </div>
        <button
          onClick={exportCSV}
          disabled={!report}
          className={cn(
            "p-2.5 rounded-xl transition-all active:scale-90 ml-auto shrink-0",
            "bg-blue-600 text-white hover:bg-blue-700 shadow-sm shadow-blue-600/20",
            "disabled:opacity-40 disabled:cursor-not-allowed"
          )}
          aria-label="Exportar CSV"
        >
          <Download className="w-4 h-4" />
        </button>
      </div>

      {/* Month selector + generate */}
      <div
        className={cn(
          "rounded-2xl border p-4",
          "bg-white border-gray-200",
          "dark:bg-gray-800 dark:border-gray-700"
        )}
      >
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
          Mês de referência
        </label>
        <input
          type="month"
          value={month}
          onChange={(e) => {
            setMonth(e.target.value);
            setLoading(true);
          }}
          className={cn(
            "w-full px-4 py-2.5 rounded-xl border text-sm mb-3",
            "border-gray-300 bg-white text-gray-900",
            "dark:border-gray-600 dark:bg-gray-700 dark:text-white",
            "focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 outline-none transition-all"
          )}
        />
        <button
          onClick={generateReport}
          disabled={generating}
          className={cn(
            "w-full py-2.5 rounded-xl text-sm font-medium transition-all flex items-center justify-center gap-2",
            "bg-blue-600 text-white hover:bg-blue-700 active:scale-[0.98]",
            "disabled:opacity-50 disabled:cursor-not-allowed"
          )}
        >
          {generating ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Gerando...
            </>
          ) : (
            "Gerar Relatório"
          )}
        </button>
      </div>

      {/* Loading skeleton */}
      {loading ? (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            {[0, 1].map((i) => (
              <div
                key={i}
                className={cn(
                  "rounded-2xl p-4 animate-pulse",
                  "bg-gray-100 dark:bg-gray-700/50"
                )}
              >
                <div className="h-4 w-16 bg-gray-200 dark:bg-gray-600 rounded mb-3" />
                <div className="h-7 w-24 bg-gray-200 dark:bg-gray-600 rounded" />
              </div>
            ))}
          </div>
          <div
            className={cn(
              "rounded-2xl p-5 animate-pulse",
              "bg-gray-100 dark:bg-gray-700/50"
            )}
          >
            <div className="h-5 w-40 bg-gray-200 dark:bg-gray-600 rounded mb-4" />
            <div className="space-y-3">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-10 bg-gray-200 dark:bg-gray-600 rounded"
                />
              ))}
            </div>
          </div>
        </div>
      ) : report ? (
        <>
          {/* Summary cards */}
          <div className="grid grid-cols-2 gap-3">
            <div
              className={cn(
                "rounded-2xl p-4 border",
                "bg-green-50 border-green-200",
                "dark:bg-green-900/20 dark:border-green-800"
              )}
            >
              <div className="flex items-center gap-2 mb-2">
                <div className="w-7 h-7 bg-green-100 dark:bg-green-900/40 rounded-lg flex items-center justify-center">
                  <TrendingUp className="w-3.5 h-3.5 text-green-600 dark:text-green-400" />
                </div>
                <p className="text-xs font-medium text-green-700 dark:text-green-400">
                  Receitas
                </p>
              </div>
              <p className="text-xl font-bold text-green-900 dark:text-green-300">
                R${" "}
                {report.totalIncome?.toLocaleString("pt-BR", {
                  minimumFractionDigits: 2,
                }) || "0,00"}
              </p>
            </div>
            <div
              className={cn(
                "rounded-2xl p-4 border",
                "bg-red-50 border-red-200",
                "dark:bg-red-900/20 dark:border-red-800"
              )}
            >
              <div className="flex items-center gap-2 mb-2">
                <div className="w-7 h-7 bg-red-100 dark:bg-red-900/40 rounded-lg flex items-center justify-center">
                  <TrendingDown className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />
                </div>
                <p className="text-xs font-medium text-red-700 dark:text-red-400">
                  Despesas
                </p>
              </div>
              <p className="text-xl font-bold text-red-900 dark:text-red-300">
                R${" "}
                {report.totalExpense?.toLocaleString("pt-BR", {
                  minimumFractionDigits: 2,
                }) || "0,00"}
              </p>
            </div>
          </div>

          {/* Breakdown */}
          <div
            className={cn(
              "rounded-2xl border p-5",
              "bg-white border-gray-200",
              "dark:bg-gray-800 dark:border-gray-700"
            )}
          >
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">
              Despesas por Categoria
            </h3>
            {report.byCategory && Object.keys(report.byCategory).length > 0 ? (
              <div className="space-y-3">
                {Object.entries(report.byCategory).map(([category, amount]) => (
                  <div key={category} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-700 dark:text-gray-300">
                        {category}
                      </span>
                      <span className="font-medium text-gray-900 dark:text-white">
                        R${" "}
                        {(amount as number).toLocaleString("pt-BR", {
                          minimumFractionDigits: 2,
                        })}
                      </span>
                    </div>
                    <div className="w-full bg-gray-100 dark:bg-gray-700 rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-blue-600 dark:bg-blue-500 h-2 rounded-full transition-all duration-500"
                        style={{
                          width: `${((amount as number) / (report.totalExpense || 1)) * 100}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-6">
                <BarChart3 className="w-8 h-8 text-gray-300 dark:text-gray-600 mx-auto mb-2" />
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Nenhuma despesa registrada neste mês
                </p>
              </div>
            )}
          </div>
        </>
      ) : (
        <div
          className={cn(
            "rounded-2xl border p-8 text-center",
            "bg-white border-gray-200",
            "dark:bg-gray-800 dark:border-gray-700"
          )}
        >
          <p className="text-gray-500 dark:text-gray-400">
            Selecione um mês e gere um relatório
          </p>
        </div>
      )}
    </div>
  );
}

function cn(...classes: (string | undefined | false)[]) {
  return classes.filter(Boolean).join(" ");
}
