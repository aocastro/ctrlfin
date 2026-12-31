"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Plus, PiggyBank, Trash2, ArrowLeft, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface CategoryOption {
  id: string;
  name: string;
  type: "INCOME" | "EXPENSE";
  color: string | null;
}

interface BudgetItem {
  id: string;
  familyId: string;
  categoryId: string;
  amount: string | number;
  month: string;
  spent: number;
  remaining: number;
  category: {
    id: string;
    name: string;
    type: string;
    color: string | null;
  };
}

function getCurrentYearMonth(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export default function BudgetsPage() {
  const [budgets, setBudgets] = useState<BudgetItem[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [familyId, setFamilyId] = useState<string>("");
  const [month, setMonth] = useState<string>(getCurrentYearMonth());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [formData, setFormData] = useState({
    categoryId: "",
    amount: "",
  });

  const fetchBudgetsAndCategories = useCallback(
    async (fid: string, targetMonth: string) => {
      if (!fid) {
        setBudgets([]);
        setCategories([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const monthIso = `${targetMonth}-01T00:00:00.000Z`;
        const [bgtRes, catRes] = await Promise.all([
          fetch(
            `/api/budgets?familyId=${encodeURIComponent(fid)}&month=${encodeURIComponent(monthIso)}`
          ),
          fetch(
            `/api/categories?familyId=${encodeURIComponent(fid)}&type=EXPENSE`
          ),
        ]);

        if (bgtRes.ok) {
          const bgtData = (await bgtRes.json()) as { budgets?: BudgetItem[] };
          setBudgets(Array.isArray(bgtData.budgets) ? bgtData.budgets : []);
        } else {
          setBudgets([]);
        }

        if (catRes.ok) {
          const catData = (await catRes.json()) as CategoryOption[];
          const list = Array.isArray(catData) ? catData : [];
          setCategories(list);
          setFormData((prev) => ({
            ...prev,
            categoryId: prev.categoryId || (list[0]?.id ?? ""),
          }));
        }
      } catch {
        setBudgets([]);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    let cancelled = false;

    const init = async () => {
      setLoading(true);
      try {
        const famRes = await fetch("/api/families");
        if (!famRes.ok) {
          if (!cancelled) setLoading(false);
          return;
        }
        const famData = (await famRes.json()) as Array<{ id?: string }>;
        if (cancelled) return;
        const activeFid = Array.isArray(famData) && famData[0]?.id ? famData[0].id : "";
        setFamilyId(activeFid);
        if (!activeFid) {
          setLoading(false);
        }
      } catch {
        if (!cancelled) setLoading(false);
      }
    };

    void init();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (familyId && month) {
      void fetchBudgetsAndCategories(familyId, month);
    }
  }, [familyId, month, fetchBudgetsAndCategories]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!familyId || !formData.categoryId) {
      setFeedback({ type: "error", text: "Selecione uma categoria de despesa." });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/budgets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          familyId,
          categoryId: formData.categoryId,
          amount: formData.amount,
          month: `${month}-01T00:00:00.000Z`,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: data.error || "Erro ao salvar orçamento.",
        });
        return;
      }

      setFeedback({ type: "success", text: "Orçamento salvo com sucesso!" });
      setShowForm(false);
      setFormData((prev) => ({ ...prev, amount: "" }));
      await fetchBudgetsAndCategories(familyId, month);
    } catch {
      setFeedback({ type: "error", text: "Erro de conexão ao salvar orçamento." });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Excluir este orçamento?")) return;
    setFeedback(null);
    try {
      const res = await fetch(`/api/budgets/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setFeedback({
          type: "error",
          text: data.error || "Erro ao excluir orçamento.",
        });
        return;
      }
      setBudgets((prev) => prev.filter((b) => b.id !== id));
      setFeedback({ type: "success", text: "Orçamento excluído." });
    } catch {
      setFeedback({ type: "error", text: "Erro de conexão ao excluir orçamento." });
    }
  };

  const totalBudget = budgets.reduce((sum, b) => sum + Number(b.amount || 0), 0);
  const totalSpent = budgets.reduce((sum, b) => sum + Number(b.spent || 0), 0);

  return (
    <div className="px-4 space-y-4">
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
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold text-gray-900 dark:text-white truncate">
            Orçamentos
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Acompanhe seus limites mensais
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setShowForm(!showForm);
            setFeedback(null);
          }}
          className={cn(
            "p-2.5 rounded-xl transition-all active:scale-90 shrink-0",
            "bg-blue-600 text-white hover:bg-blue-700 shadow-sm shadow-blue-600/20"
          )}
          aria-label="Novo orçamento"
        >
          <Plus className="w-5 h-5" />
        </button>
      </div>

      {/* Month selector */}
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
            "w-full px-4 py-2.5 rounded-xl border text-sm",
            "border-gray-300 bg-white text-gray-900",
            "dark:border-gray-600 dark:bg-gray-700 dark:text-white",
            "focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 outline-none transition-all"
          )}
        />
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

      {/* Summary card */}
      {!loading && budgets.length > 0 && (
        <div className="grid grid-cols-2 gap-3">
          <div
            className={cn(
              "rounded-2xl p-4 border",
              "bg-blue-50 border-blue-200",
              "dark:bg-blue-900/20 dark:border-blue-800"
            )}
          >
            <p className="text-xs font-medium text-blue-700 dark:text-blue-400">
              Orçado
            </p>
            <p className="text-lg font-bold text-blue-900 dark:text-blue-200 mt-1">
              R${" "}
              {totalBudget.toLocaleString("pt-BR", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </p>
          </div>
          <div
            className={cn(
              "rounded-2xl p-4 border",
              totalSpent > totalBudget
                ? "bg-red-50 border-red-200 dark:bg-red-900/20 dark:border-red-800"
                : "bg-green-50 border-green-200 dark:bg-green-900/20 dark:border-green-800"
            )}
          >
            <p
              className={cn(
                "text-xs font-medium",
                totalSpent > totalBudget
                  ? "text-red-700 dark:text-red-400"
                  : "text-green-700 dark:text-green-400"
              )}
            >
              Gasto
            </p>
            <p
              className={cn(
                "text-lg font-bold mt-1",
                totalSpent > totalBudget
                  ? "text-red-900 dark:text-red-200"
                  : "text-green-900 dark:text-green-200"
              )}
            >
              R${" "}
              {totalSpent.toLocaleString("pt-BR", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </p>
          </div>
        </div>
      )}

      {/* Create form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className={cn(
            "rounded-2xl border p-5 space-y-4 animate-fade-in",
            "bg-white border-gray-200",
            "dark:bg-gray-800 dark:border-gray-700"
          )}
        >
          <h2 className="text-sm font-semibold text-gray-900 dark:text-white">
            Definir Orçamento Mensal
          </h2>

          {categories.length === 0 ? (
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Nenhuma categoria de despesa encontrada.{" "}
              <Link
                href="/categories"
                className="text-blue-600 dark:text-blue-400 hover:underline font-medium"
              >
                Criar categoria
              </Link>
            </p>
          ) : (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                  Categoria
                </label>
                <select
                  value={formData.categoryId}
                  onChange={(e) =>
                    setFormData({ ...formData, categoryId: e.target.value })
                  }
                  required
                  className={cn(
                    "w-full px-4 py-2.5 rounded-xl border text-sm",
                    "border-gray-300 bg-white text-gray-900",
                    "dark:border-gray-600 dark:bg-gray-700 dark:text-white",
                    "focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 outline-none transition-all"
                  )}
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                  Limite mensal (R$)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  placeholder="0,00"
                  value={formData.amount}
                  onChange={(e) =>
                    setFormData({ ...formData, amount: e.target.value })
                  }
                  required
                  className={cn(
                    "w-full px-4 py-2.5 rounded-xl border text-sm",
                    "border-gray-300 bg-white text-gray-900",
                    "dark:border-gray-600 dark:bg-gray-700 dark:text-white",
                    "focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 outline-none transition-all"
                  )}
                />
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 bg-blue-600 text-white py-2.5 rounded-xl hover:bg-blue-700 active:scale-[0.98] transition-all font-medium text-sm flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  Salvar
                </button>
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className={cn(
                    "px-5 py-2.5 rounded-xl text-sm font-medium transition-colors",
                    "border border-gray-300 text-gray-700 hover:bg-gray-50",
                    "dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-700"
                  )}
                >
                  Cancelar
                </button>
              </div>
            </>
          )}
        </form>
      )}

      {/* Budgets list */}
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600" />
        </div>
      ) : budgets.length === 0 ? (
        <div
          className={cn(
            "rounded-2xl p-8 text-center border",
            "bg-white border-gray-200",
            "dark:bg-gray-800 dark:border-gray-700"
          )}
        >
          <div className="w-12 h-12 bg-gray-100 dark:bg-gray-700 rounded-xl flex items-center justify-center mx-auto mb-3">
            <PiggyBank className="w-6 h-6 text-gray-400 dark:text-gray-500" />
          </div>
          <p className="text-gray-600 dark:text-gray-400 font-medium">
            Nenhum orçamento definido para este mês
          </p>
          <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">
            Toque em + para definir limites por categoria
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {budgets.map((budget) => {
            const limit = Number(budget.amount || 0);
            const spent = Number(budget.spent || 0);
            const pct = limit > 0 ? Math.min(100, (spent / limit) * 100) : 0;
            const rawPct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
            const isOver = spent > limit;
            const isWarn = !isOver && pct >= 80;

            return (
              <div
                key={budget.id}
                className={cn(
                  "rounded-2xl border p-4 space-y-3",
                  "bg-white border-gray-200",
                  "dark:bg-gray-800 dark:border-gray-700"
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{
                        backgroundColor: budget.category?.color || "#3B82F6",
                      }}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">
                        {budget.category?.name || "Categoria"}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {rawPct}% utilizado
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDelete(budget.id)}
                    className={cn(
                      "p-1.5 rounded-lg transition-colors shrink-0",
                      "text-gray-400 hover:text-red-600 hover:bg-red-50",
                      "dark:hover:text-red-400 dark:hover:bg-red-900/25"
                    )}
                    aria-label={`Excluir orçamento ${budget.category?.name || ""}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="w-full h-2.5 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-500",
                      isOver
                        ? "bg-red-500"
                        : isWarn
                          ? "bg-yellow-500"
                          : "bg-green-500"
                    )}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-600 dark:text-gray-400">
                    Gasto:{" "}
                    <strong className="text-gray-900 dark:text-white">
                      R${" "}
                      {spent.toLocaleString("pt-BR", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </strong>
                  </span>
                  <span className="text-gray-600 dark:text-gray-400">
                    Limite:{" "}
                    <strong className="text-gray-900 dark:text-white">
                      R${" "}
                      {limit.toLocaleString("pt-BR", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </strong>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
