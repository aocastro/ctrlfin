"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  ArrowUpCircle,
  ArrowDownCircle,
  Calendar,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface Transaction {
  id: string;
  description: string;
  amount: string;
  type: string;
  status: string;
  dueDate: string;
  paidDate: string | null;
  account: { name: string } | null;
  category: { name: string } | null;
}

const FILTERS = [
  { key: "ALL", label: "Todas" },
  { key: "PENDING", label: "Pendentes" },
  { key: "PAID", label: "Pagas" },
  { key: "CANCELLED", label: "Canceladas" },
] as const;

export default function TransactionsClient() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>("ALL");
  const router = useRouter();

  const fetchTransactions = useCallback(async (activeFilter: string) => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/transactions?status=${encodeURIComponent(activeFilter)}`
      );
      if (res.ok) {
        const data = await res.json();
        setTransactions(Array.isArray(data) ? data : []);
      } else {
        setTransactions([]);
      }
    } catch {
      setTransactions([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTransactions(filter);
  }, [filter, fetchTransactions]);

  return (
    <div className="px-4 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          Transações
        </h1>
        <button
          onClick={() => router.push("/transactions/new")}
          className={cn(
            "p-2.5 rounded-xl transition-all active:scale-90",
            "bg-blue-600 text-white hover:bg-blue-700 shadow-sm shadow-blue-600/20"
          )}
          aria-label="Nova transação"
        >
          <Plus className="w-5 h-5" />
        </button>
      </div>

      {/* Scrollable filter pills */}
      <div className="filter-scroll">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            className={cn(
              "px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-all shrink-0",
              filter === f.key
                ? "bg-blue-600 text-white shadow-sm shadow-blue-600/20"
                : cn(
                    "bg-white border text-gray-600 hover:bg-gray-50",
                    "dark:bg-gray-800 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-700"
                  )
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600" />
        </div>
      ) : transactions.length === 0 ? (
        <div
          className={cn(
            "rounded-2xl p-8 text-center border",
            "bg-white border-gray-200",
            "dark:bg-gray-800 dark:border-gray-700"
          )}
        >
          <div className="w-12 h-12 bg-gray-100 dark:bg-gray-700 rounded-xl flex items-center justify-center mx-auto mb-3">
            <Calendar className="w-6 h-6 text-gray-400 dark:text-gray-500" />
          </div>
          <p className="text-gray-600 dark:text-gray-400 font-medium">
            Nenhuma transação encontrada
          </p>
          <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">
            {filter !== "ALL"
              ? "Tente mudar o filtro ou adicione uma nova transação"
              : "Adicione sua primeira transação para começar"}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {transactions.map((transaction) => (
            <div
              key={transaction.id}
              className={cn(
                "rounded-2xl border p-4 transition-colors",
                "bg-white border-gray-200",
                "dark:bg-gray-800 dark:border-gray-700",
                "hover:border-blue-200 dark:hover:border-blue-800"
              )}
            >
              <div className="flex items-center gap-3">
                {/* Icon */}
                <div
                  className={cn(
                    "w-10 h-10 rounded-xl flex items-center justify-center shrink-0",
                    transaction.type === "INCOME"
                      ? "bg-green-50 dark:bg-green-900/25"
                      : "bg-red-50 dark:bg-red-900/25"
                  )}
                >
                  {transaction.type === "INCOME" ? (
                    <ArrowDownCircle className="w-5 h-5 text-green-600 dark:text-green-400" />
                  ) : (
                    <ArrowUpCircle className="w-5 h-5 text-red-600 dark:text-red-400" />
                  )}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                    {transaction.description}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 truncate">
                    {transaction.category?.name || "Sem categoria"}
                    {" • "}
                    {transaction.account?.name || "Conta"}
                  </p>
                </div>

                {/* Amount + Status */}
                <div className="text-right shrink-0 ml-2">
                  <p
                    className={cn(
                      "text-sm font-semibold",
                      transaction.type === "INCOME"
                        ? "text-green-600 dark:text-green-400"
                        : "text-red-600 dark:text-red-400"
                    )}
                  >
                    {transaction.type === "INCOME" ? "+" : "-"} R${" "}
                    {Number(transaction.amount).toLocaleString("pt-BR", {
                      minimumFractionDigits: 2,
                    })}
                  </p>
                  <StatusBadge status={transaction.status} />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    PAID: "bg-green-50 text-green-700 dark:bg-green-900/25 dark:text-green-400",
    PENDING:
      "bg-yellow-50 text-yellow-700 dark:bg-yellow-900/25 dark:text-yellow-400",
    CANCELLED:
      "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400",
  };
  const labels: Record<string, string> = {
    PAID: "Paga",
    PENDING: "Pendente",
    CANCELLED: "Cancelada",
  };

  return (
    <span
      className={cn(
        "text-[10px] font-medium px-2 py-0.5 rounded-full inline-block mt-1",
        styles[status] || styles.CANCELLED
      )}
    >
      {labels[status] || status}
    </span>
  );
}
