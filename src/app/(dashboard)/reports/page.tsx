"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  BarChart3,
  Download,
  TrendingUp,
  TrendingDown,
  ArrowLeft,
  Loader2,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { cn } from "@/lib/utils";

interface CategoryBreakdownItem {
  name: string;
  amount: number;
  count: number;
}

interface ReportTransaction {
  id: string;
  description: string;
  type: string;
  amount: string | number;
  status: string;
  dueDate: string;
  category?: { name?: string | null } | null;
  account?: { name?: string | null } | null;
}

interface ReportData {
  totalIncome: number;
  totalExpense: number;
  pendingExpense?: number;
  balance?: number;
  byCategory: Record<string, CategoryBreakdownItem | number>;
  transactions: ReportTransaction[];
}

interface ComparisonPoint {
  month: string;
  income: number;
  expense: number;
  balance: number;
}

const PT_MONTHS = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
] as const;

function formatMonthLabel(ym: string): string {
  if (!ym || !/^\d{4}-\d{2}$/.test(ym)) return "";
  const [year, m] = ym.split("-").map(Number);
  const monthName = PT_MONTHS[m - 1];
  if (!monthName || !year) return ym;
  return `${monthName} de ${year}`;
}

function getCurrentYearMonth(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export default function ReportsClient() {
  const [report, setReport] = useState<ReportData | null>(null);
  const [comparison, setComparison] = useState<ComparisonPoint[]>([]);
  const [familyId, setFamilyId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [month, setMonth] = useState<string>("");

  const fetchReport = useCallback(async (targetMonth: string, fid: string) => {
    if (!targetMonth) return;
    setGenerating(true);
    try {
      const params = new URLSearchParams({ month: targetMonth });
      if (fid) params.set("familyId", fid);
      const res = await fetch(`/api/reports/monthly?${params.toString()}`);
      if (res.ok) {
        const data = (await res.json()) as ReportData;
        setReport(data);

        if (fid) {
          const [y, m] = targetMonth.split("-").map(Number);
          const startDate = new Date(Date.UTC(y, m - 6, 1));
          const startMonth = `${startDate.getUTCFullYear()}-${String(startDate.getUTCMonth() + 1).padStart(2, "0")}`;
          const cmpRes = await fetch(
            `/api/reports/comparison?familyId=${encodeURIComponent(fid)}&startMonth=${encodeURIComponent(startMonth)}&endMonth=${encodeURIComponent(targetMonth)}`
          );
          if (cmpRes.ok) {
            const cmpData = (await cmpRes.json()) as ComparisonPoint[];
            setComparison(Array.isArray(cmpData) ? cmpData : []);
          } else {
            setComparison([
              {
                month: targetMonth,
                income: Number(data.totalIncome) || 0,
                expense: Number(data.totalExpense) || 0,
                balance:
                  (Number(data.totalIncome) || 0) -
                  (Number(data.totalExpense) || 0),
              },
            ]);
          }
        } else {
          setComparison([
            {
              month: targetMonth,
              income: Number(data.totalIncome) || 0,
              expense: Number(data.totalExpense) || 0,
              balance:
                (Number(data.totalIncome) || 0) -
                (Number(data.totalExpense) || 0),
            },
          ]);
        }
      } else {
        setReport(null);
        setComparison([]);
      }
    } catch {
      setReport(null);
      setComparison([]);
    } finally {
      setLoading(false);
      setGenerating(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const initialMonth = getCurrentYearMonth();
    setMonth(initialMonth);

    const init = async () => {
      setLoading(true);
      let activeFid = "";
      try {
        const famRes = await fetch("/api/families");
        if (famRes.ok) {
          const famData = await famRes.json();
          if (Array.isArray(famData) && famData[0]?.id) {
            activeFid = famData[0].id as string;
          }
        }
      } catch {
        // Proceed with empty familyId; API resolves first membership or empty report
      }

      if (cancelled) return;
      setFamilyId(activeFid);
      await fetchReport(initialMonth, activeFid);
    };

    init();
    return () => {
      cancelled = true;
    };
  }, [fetchReport]);

  const generateReport = async () => {
    const targetMonth = month || getCurrentYearMonth();
    if (!month) setMonth(targetMonth);
    await fetchReport(targetMonth, familyId);
  };

  const hasTransactions = Boolean(
    report?.transactions && report.transactions.length > 0
  );

  const exportCSV = () => {
    if (!report?.transactions || report.transactions.length === 0) return;
    const headers = [
      "Descrição",
      "Tipo",
      "Valor",
      "Status",
      "Data",
      "Categoria",
      "Conta",
    ];
    const escapeCsv = (val: unknown) => {
      const str = String(val ?? "");
      return str.includes(",") || str.includes('"') || str.includes("\n")
        ? `"${str.replace(/"/g, '""')}"`
        : str;
    };
    const formatDatePtBr = (iso: string) => {
      if (!iso) return "";
      const datePart = String(iso).slice(0, 10);
      if (/^\d{4}-\d{2}-\d{2}$/.test(datePart)) {
        const [y, m, d] = datePart.split("-");
        return `${d}/${m}/${y}`;
      }
      return datePart;
    };

    const rows = report.transactions.map((t) => [
      escapeCsv(t.description),
      escapeCsv(t.type),
      escapeCsv(t.amount),
      escapeCsv(t.status),
      escapeCsv(formatDatePtBr(t.dueDate)),
      escapeCsv(t.category?.name || ""),
      escapeCsv(t.account?.name || ""),
    ]);

    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `relatorio-${month || "mensal"}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const monthLabel = formatMonthLabel(month);

  const categoryEntries = report?.byCategory
    ? Object.entries(report.byCategory).map(([key, entry]) => {
        if (typeof entry === "object" && entry !== null) {
          return {
            key,
            name: entry.name || key,
            amount: Number(entry.amount) || 0,
            count: Number(entry.count) || 0,
          };
        }
        return {
          key,
          name: key,
          amount: Number(entry) || 0,
          count: 0,
        };
      })
    : [];

  const totalCategoryAmount =
    categoryEntries.reduce((sum, item) => sum + item.amount, 0) || 1;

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
          <p className="text-xs text-gray-500 dark:text-gray-400 min-h-[1rem]">
            {monthLabel}
          </p>
        </div>
        <button
          type="button"
          onClick={exportCSV}
          disabled={!hasTransactions}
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
          onChange={(e) => setMonth(e.target.value)}
          className={cn(
            "w-full px-4 py-2.5 rounded-xl border text-sm mb-3",
            "border-gray-300 bg-white text-gray-900",
            "dark:border-gray-600 dark:bg-gray-700 dark:text-white",
            "focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 outline-none transition-all"
          )}
        />
        <button
          type="button"
          onClick={generateReport}
          disabled={generating || !month}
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
                {(Number(report.totalIncome) || 0).toLocaleString("pt-BR", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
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
                {(Number(report.totalExpense) || 0).toLocaleString("pt-BR", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </p>
            </div>
          </div>

          {/* Recharts BarChart */}
          <div
            className={cn(
              "rounded-2xl border p-5",
              "bg-white border-gray-200",
              "dark:bg-gray-800 dark:border-gray-700"
            )}
          >
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">
              Comparativo Receitas vs Despesas
            </h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={
                    comparison.length > 0
                      ? comparison
                      : [
                          {
                            month: month || "Mês",
                            income: Number(report.totalIncome) || 0,
                            expense: Number(report.totalExpense) || 0,
                          },
                        ]
                  }
                  margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip
                    formatter={(value: number | string) =>
                      `R$ ${Number(value || 0).toLocaleString("pt-BR", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}`
                    }
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar
                    dataKey="income"
                    name="Receitas"
                    fill="#10b981"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="expense"
                    name="Despesas"
                    fill="#ef4444"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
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
            {categoryEntries.length > 0 ? (
              <div className="space-y-3">
                {categoryEntries.map((item) => {
                  const pct = Math.min(
                    100,
                    Math.max(0, (item.amount / totalCategoryAmount) * 100)
                  );
                  return (
                    <div key={item.key} className="space-y-1.5">
                      <div className="flex items-center justify-between text-sm gap-2">
                        <span className="text-gray-700 dark:text-gray-300 truncate">
                          {item.name}
                          {item.count > 0 ? ` (${item.count})` : ""}
                        </span>
                        <span className="font-medium text-gray-900 dark:text-white shrink-0">
                          R${" "}
                          {item.amount.toLocaleString("pt-BR", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                      </div>
                      <div className="w-full bg-gray-100 dark:bg-gray-700 rounded-full h-2 overflow-hidden">
                        <div
                          className="bg-blue-600 dark:bg-blue-500 h-2 rounded-full transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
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
