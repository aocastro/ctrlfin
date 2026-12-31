"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  ArrowUpCircle,
  ArrowDownCircle,
  Calendar,
  CheckCircle2,
  Edit2,
  Trash2,
  RefreshCw,
  FileSpreadsheet,
  Loader2,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface Transaction {
  id: string;
  familyId?: string;
  description: string;
  amount: string;
  type: string;
  status: string;
  dueDate: string;
  paidDate: string | null;
  account: { name: string } | null;
  category: { name: string } | null;
}

interface EditFormState {
  description: string;
  amount: string;
  dueDate: string;
  status: string;
}

const FILTERS = [
  { key: "ALL", label: "Todas" },
  { key: "PENDING", label: "Pendentes" },
  { key: "PAID", label: "Pagas" },
  { key: "CANCELLED", label: "Canceladas" },
] as const;

export default function TransactionsClient() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [familyId, setFamilyId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>("ALL");
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [recurringLoading, setRecurringLoading] = useState(false);
  const [seedLoading, setSeedLoading] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [editSaving, setEditSaving] = useState(false);
  const [editForm, setEditForm] = useState<EditFormState>({
    description: "",
    amount: "",
    dueDate: "",
    status: "PENDING",
  });
  const router = useRouter();

  const fetchTransactions = useCallback(async (activeFilter: string) => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/transactions?status=${encodeURIComponent(activeFilter)}`
      );
      if (res.ok) {
        const data = (await res.json()) as unknown;
        setTransactions(Array.isArray(data) ? (data as Transaction[]) : []);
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
    let cancelled = false;
    const loadFamily = async () => {
      try {
        const res = await fetch("/api/families");
        if (!res.ok) return;
        const data = (await res.json()) as Array<{ id?: string }>;
        if (!cancelled && Array.isArray(data) && data[0]?.id) {
          setFamilyId(data[0].id);
        }
      } catch {
        // Ignore; actions will handle missing familyId gracefully
      }
    };
    void loadFamily();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    void fetchTransactions(filter);
  }, [filter, fetchTransactions]);

  const handlePay = async (id: string) => {
    setActionLoadingId(id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/transactions/${id}/pay`, {
        method: "POST",
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setFeedback({
          type: "error",
          text: data.error || "Não foi possível marcar como paga.",
        });
        return;
      }
      setFeedback({ type: "success", text: "Transação marcada como paga!" });
      await fetchTransactions(filter);
    } catch {
      setFeedback({ type: "error", text: "Erro de conexão ao pagar transação." });
    } finally {
      setActionLoadingId(null);
    }
  };

  const openEdit = (tx: Transaction) => {
    setEditingTx(tx);
    setEditForm({
      description: tx.description,
      amount: String(tx.amount ?? "0"),
      dueDate: tx.dueDate ? String(tx.dueDate).slice(0, 10) : "",
      status: tx.status || "PENDING",
    });
    setFeedback(null);
  };

  const handleEditSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editingTx) return;
    setEditSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/transactions/${editingTx.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description: editForm.description.trim(),
          amount: String(editForm.amount || "0"),
          dueDate: editForm.dueDate
            ? new Date(`${editForm.dueDate}T12:00:00.000Z`).toISOString()
            : undefined,
          status: editForm.status,
          paidDate:
            editForm.status === "PAID"
              ? editingTx.paidDate || new Date().toISOString()
              : null,
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setFeedback({
          type: "error",
          text: data.error || "Erro ao atualizar transação.",
        });
        return;
      }
      setEditingTx(null);
      setFeedback({ type: "success", text: "Transação atualizada!" });
      await fetchTransactions(filter);
    } catch {
      setFeedback({
        type: "error",
        text: "Erro de conexão ao atualizar transação.",
      });
    } finally {
      setEditSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Tem certeza que deseja excluir esta transação?")) return;
    setActionLoadingId(id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/transactions/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setFeedback({
          type: "error",
          text: data.error || "Não foi possível excluir a transação.",
        });
        return;
      }
      setTransactions((prev) => prev.filter((tx) => tx.id !== id));
      setFeedback({ type: "success", text: "Transação excluída." });
    } catch {
      setFeedback({
        type: "error",
        text: "Erro de conexão ao excluir transação.",
      });
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleGenerateRecurring = async () => {
    const activeFid = familyId || transactions[0]?.familyId || "";
    if (!activeFid) {
      setFeedback({
        type: "error",
        text: "Nenhuma família encontrada para gerar recorrências.",
      });
      return;
    }
    setRecurringLoading(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/transactions/recurring", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ familyId: activeFid }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        created?: number;
        error?: string;
      };
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: data.error || "Erro ao gerar recorrências.",
        });
        return;
      }
      setFeedback({
        type: "success",
        text: `${data.created ?? 0} transação(ões) recorrente(s) gerada(s).`,
      });
      await fetchTransactions(filter);
    } catch {
      setFeedback({
        type: "error",
        text: "Erro de conexão ao gerar recorrências.",
      });
    } finally {
      setRecurringLoading(false);
    }
  };

  const handleSeed2027 = async () => {
    setSeedLoading(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/families/seed-2027", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(familyId ? { familyId } : {}),
      });
      const data = (await res.json().catch(() => ({}))) as {
        createdCount?: number;
        error?: string;
      };
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: data.error || "Erro ao importar Planilha 2027.",
        });
        return;
      }
      const count = data.createdCount ?? 0;
      setFeedback({
        type: "success",
        text:
          count > 0
            ? `Planilha 2027 importada: ${count} lançamento(s) criado(s).`
            : "Planilha 2027 já está atualizada (0 novos lançamentos).",
      });
      await fetchTransactions(filter);
    } catch {
      setFeedback({
        type: "error",
        text: "Erro de conexão ao importar Planilha 2027.",
      });
    } finally {
      setSeedLoading(false);
    }
  };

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

      {/* Secondary toolbar */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void handleGenerateRecurring()}
          disabled={recurringLoading}
          className={cn(
            "inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition-all",
            "bg-white border border-gray-200 text-gray-700 hover:bg-gray-50",
            "dark:bg-gray-800 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-700",
            "disabled:opacity-50 disabled:cursor-not-allowed"
          )}
        >
          {recurringLoading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <RefreshCw className="w-3.5 h-3.5" />
          )}
          Gerar Recorrências
        </button>
        <button
          type="button"
          onClick={() => void handleSeed2027()}
          disabled={seedLoading}
          className={cn(
            "inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition-all",
            "bg-indigo-50 border border-indigo-200 text-indigo-700 hover:bg-indigo-100",
            "dark:bg-indigo-900/25 dark:border-indigo-800 dark:text-indigo-300 dark:hover:bg-indigo-900/40",
            "disabled:opacity-50 disabled:cursor-not-allowed"
          )}
        >
          {seedLoading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <FileSpreadsheet className="w-3.5 h-3.5" />
          )}
          Importar Planilha 2027
        </button>
      </div>

      {feedback && (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={cn(
            "px-4 py-3 rounded-xl text-sm border",
            feedback.type === "success"
              ? "bg-green-50 border-green-200 text-green-700 dark:bg-green-900/20 dark:border-green-800 dark:text-green-400"
              : "bg-red-50 border-red-200 text-red-700 dark:bg-red-900/20 dark:border-red-800 dark:text-red-400"
          )}
        >
          {feedback.text}
        </div>
      )}

      {/* Edit Modal */}
      {editingTx && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Editar transação"
        >
          <form
            onSubmit={handleEditSubmit}
            className={cn(
              "w-full max-w-md rounded-2xl border p-5 space-y-4 shadow-xl",
              "bg-white border-gray-200",
              "dark:bg-gray-800 dark:border-gray-700"
            )}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-gray-900 dark:text-white">
                Editar Transação
              </h2>
              <button
                type="button"
                onClick={() => setEditingTx(null)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                aria-label="Fechar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Descrição
              </label>
              <input
                type="text"
                value={editForm.description}
                onChange={(e) =>
                  setEditForm({ ...editForm, description: e.target.value })
                }
                required
                className={cn(
                  "w-full px-3.5 py-2.5 rounded-xl border text-sm",
                  "border-gray-300 bg-white text-gray-900",
                  "dark:border-gray-600 dark:bg-gray-700 dark:text-white",
                  "focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 outline-none"
                )}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Valor (R$)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={editForm.amount}
                  onChange={(e) =>
                    setEditForm({ ...editForm, amount: e.target.value })
                  }
                  required
                  className={cn(
                    "w-full px-3.5 py-2.5 rounded-xl border text-sm",
                    "border-gray-300 bg-white text-gray-900",
                    "dark:border-gray-600 dark:bg-gray-700 dark:text-white",
                    "focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 outline-none"
                  )}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Vencimento
                </label>
                <input
                  type="date"
                  value={editForm.dueDate}
                  onChange={(e) =>
                    setEditForm({ ...editForm, dueDate: e.target.value })
                  }
                  required
                  className={cn(
                    "w-full px-3.5 py-2.5 rounded-xl border text-sm",
                    "border-gray-300 bg-white text-gray-900",
                    "dark:border-gray-600 dark:bg-gray-700 dark:text-white",
                    "focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 outline-none"
                  )}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Status
              </label>
              <select
                value={editForm.status}
                onChange={(e) =>
                  setEditForm({ ...editForm, status: e.target.value })
                }
                className={cn(
                  "w-full px-3.5 py-2.5 rounded-xl border text-sm",
                  "border-gray-300 bg-white text-gray-900",
                  "dark:border-gray-600 dark:bg-gray-700 dark:text-white",
                  "focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 outline-none"
                )}
              >
                <option value="PENDING">Pendente</option>
                <option value="PAID">Paga</option>
                <option value="CANCELLED">Cancelada</option>
              </select>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="submit"
                disabled={editSaving}
                className="flex-1 bg-blue-600 text-white py-2.5 rounded-xl hover:bg-blue-700 transition-all font-medium text-sm flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {editSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                Salvar
              </button>
              <button
                type="button"
                onClick={() => setEditingTx(null)}
                className={cn(
                  "px-4 py-2.5 rounded-xl text-sm font-medium transition-colors",
                  "border border-gray-300 text-gray-700 hover:bg-gray-50",
                  "dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-700"
                )}
              >
                Cancelar
              </button>
            </div>
          </form>
        </div>
      )}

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
          {transactions.map((transaction) => {
            const isBusy = actionLoadingId === transaction.id;
            return (
              <div
                key={transaction.id}
                className={cn(
                  "rounded-2xl border p-4 transition-colors space-y-3",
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

                {/* Action buttons */}
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100 dark:border-gray-700/80">
                  {transaction.status === "PENDING" && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handlePay(transaction.id)}
                      className={cn(
                        "inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors",
                        "bg-green-50 text-green-700 hover:bg-green-100",
                        "dark:bg-green-900/25 dark:text-green-400 dark:hover:bg-green-900/40",
                        "disabled:opacity-50"
                      )}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Pagar
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => openEdit(transaction)}
                    className={cn(
                      "inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors",
                      "text-gray-600 hover:text-blue-600 hover:bg-blue-50",
                      "dark:text-gray-300 dark:hover:text-blue-400 dark:hover:bg-blue-900/25",
                      "disabled:opacity-50"
                    )}
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    Editar
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleDelete(transaction.id)}
                    className={cn(
                      "inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors",
                      "text-gray-600 hover:text-red-600 hover:bg-red-50",
                      "dark:text-gray-300 dark:hover:text-red-400 dark:hover:bg-red-900/25",
                      "disabled:opacity-50"
                    )}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Excluir
                  </button>
                </div>
              </div>
            );
          })}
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
