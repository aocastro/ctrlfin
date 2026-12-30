"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BarChart3, Download, TrendingUp, TrendingDown, Calendar } from "lucide-react";

export default function ReportsClient() {
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const router = useRouter();

  const generateReport = async () => {
    setLoading(true);
    const res = await fetch(`/api/reports/monthly?month=${month}`);
    const data = await res.json();
    setReport(data);
    setLoading(false);
  };

  useEffect(() => {
    generateReport();
  }, []);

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

  return (
    <div className="px-4 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          Relatórios
        </h1>
        <button
          onClick={exportCSV}
          className="p-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700"
        >
          <Download className="w-5 h-5" />
        </button>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl p-4">
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
          Mês
        </label>
        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="w-full px-4 py-2 rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
        />
        <button
          onClick={generateReport}
          disabled={loading}
          className="w-full mt-3 bg-blue-600 text-white py-2 rounded-xl hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? "Gerando..." : "Gerar Relatório"}
        </button>
      </div>

      {report && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-green-50 dark:bg-green-900/20 rounded-2xl p-4 border border-green-200 dark:border-green-800">
              <div className="flex items-center gap-2 mb-2">
                <TrendingUp className="w-5 h-5 text-green-600" />
                <p className="text-sm text-green-700 dark:text-green-400">Receitas</p>
              </div>
              <p className="text-xl font-bold text-green-900 dark:text-green-300">
                R$ {report.totalIncome?.toLocaleString("pt-BR", { minimumFractionDigits: 2 }) || "0,00"}
              </p>
            </div>
            <div className="bg-red-50 dark:bg-red-900/20 rounded-2xl p-4 border border-red-200 dark:border-red-800">
              <div className="flex items-center gap-2 mb-2">
                <TrendingDown className="w-5 h-5 text-red-600" />
                <p className="text-sm text-red-700 dark:text-red-400">Despesas</p>
              </div>
              <p className="text-xl font-bold text-red-900 dark:text-red-300">
                R$ {report.totalExpense?.toLocaleString("pt-BR", { minimumFractionDigits: 2 }) || "0,00"}
              </p>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-2xl p-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
              Despesas por Categoria
            </h3>
            {report.byCategory && Object.keys(report.byCategory).length > 0 ? (
              <div className="space-y-3">
                {Object.entries(report.byCategory).map(([category, amount]) => (
                  <div key={category} className="space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-700 dark:text-gray-300">{category}</span>
                      <span className="font-medium text-gray-900 dark:text-white">
                        R$ {(amount as number).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                    <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                      <div
                        className="bg-blue-600 h-2 rounded-full"
                        style={{
                          width: `${((amount as number) / (report.totalExpense || 1)) * 100}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-gray-500 text-center py-4">
                Nenhuma despesa registrada
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
