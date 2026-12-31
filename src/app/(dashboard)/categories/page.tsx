"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Plus,
  Tag,
  Edit2,
  Trash2,
  ArrowLeft,
  Loader2,
  ArrowDownCircle,
  ArrowUpCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface Category {
  id: string;
  familyId: string;
  name: string;
  type: "INCOME" | "EXPENSE";
  icon: string | null;
  color: string | null;
  _count?: {
    transactions: number;
    budgets: number;
  };
}

const COLOR_PRESETS = [
  "#3B82F6",
  "#10B981",
  "#EF4444",
  "#F59E0B",
  "#8B5CF6",
  "#EC4899",
  "#06B6D4",
  "#6366F1",
] as const;

const TYPE_FILTERS = [
  { key: "ALL", label: "Todas" },
  { key: "EXPENSE", label: "Despesas" },
  { key: "INCOME", label: "Receitas" },
] as const;

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [familyId, setFamilyId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [formData, setFormData] = useState<{
    name: string;
    type: "INCOME" | "EXPENSE";
    color: string;
  }>({
    name: "",
    type: "EXPENSE",
    color: "#3B82F6",
  });

  const fetchCategories = useCallback(async (fid: string) => {
    if (!fid) {
      setCategories([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/categories?familyId=${encodeURIComponent(fid)}`);
      if (res.ok) {
        const data = (await res.json()) as unknown;
        setCategories(Array.isArray(data) ? (data as Category[]) : []);
      } else {
        setCategories([]);
      }
    } catch {
      setCategories([]);
    } finally {
      setLoading(false);
    }
  }, []);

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
        if (activeFid) {
          await fetchCategories(activeFid);
        } else {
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
  }, [fetchCategories]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!familyId) {
      setFeedback({ type: "error", text: "Crie uma família antes de cadastrar categorias." });
      return;
    }

    setSaving(true);
    setFeedback(null);

    try {
      const url = editing ? `/api/categories/${editing.id}` : "/api/categories";
      const method = editing ? "PUT" : "POST";
      const payload = editing
        ? {
            name: formData.name.trim(),
            type: formData.type,
            color: formData.color,
          }
        : {
            familyId,
            name: formData.name.trim(),
            type: formData.type,
            color: formData.color,
          };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: data.error || "Não foi possível salvar a categoria.",
        });
        return;
      }

      setFeedback({
        type: "success",
        text: editing ? "Categoria atualizada!" : "Categoria criada!",
      });
      setShowForm(false);
      setEditing(null);
      setFormData({ name: "", type: "EXPENSE", color: "#3B82F6" });
      await fetchCategories(familyId);
    } catch {
      setFeedback({ type: "error", text: "Erro de conexão ao salvar categoria." });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (category: Category) => {
    if (!confirm(`Excluir a categoria "${category.name}"?`)) return;
    setFeedback(null);

    try {
      const res = await fetch(`/api/categories/${category.id}`, {
        method: "DELETE",
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: data.error || "Não foi possível excluir a categoria.",
        });
        return;
      }

      setFeedback({ type: "success", text: "Categoria excluída." });
      setCategories((prev) => prev.filter((c) => c.id !== category.id));
    } catch {
      setFeedback({ type: "error", text: "Erro de conexão ao excluir categoria." });
    }
  };

  const filteredCategories =
    typeFilter === "ALL"
      ? categories
      : categories.filter((c) => c.type === typeFilter);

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
            Categorias
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Organize suas receitas e despesas
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setShowForm(!showForm);
            setEditing(null);
            setFeedback(null);
            setFormData({ name: "", type: "EXPENSE", color: "#3B82F6" });
          }}
          className={cn(
            "p-2.5 rounded-xl transition-all active:scale-90 shrink-0",
            "bg-blue-600 text-white hover:bg-blue-700 shadow-sm shadow-blue-600/20"
          )}
          aria-label="Nova categoria"
        >
          <Plus className="w-5 h-5" />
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

      {/* Filter pills */}
      <div className="filter-scroll">
        {TYPE_FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setTypeFilter(f.key)}
            className={cn(
              "px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-all shrink-0",
              typeFilter === f.key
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

      {/* Create/Edit form */}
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
            {editing ? "Editar Categoria" : "Nova Categoria"}
          </h2>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
              Nome
            </label>
            <input
              type="text"
              placeholder="Ex: Alimentação"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
              className={cn(
                "w-full px-4 py-2.5 rounded-xl border text-sm",
                "border-gray-300 bg-white text-gray-900",
                "dark:border-gray-600 dark:bg-gray-700 dark:text-white",
                "focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 outline-none transition-all"
              )}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
              Tipo
            </label>
            <select
              value={formData.type}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  type: e.target.value as "INCOME" | "EXPENSE",
                })
              }
              className={cn(
                "w-full px-4 py-2.5 rounded-xl border text-sm",
                "border-gray-300 bg-white text-gray-900",
                "dark:border-gray-600 dark:bg-gray-700 dark:text-white",
                "focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 outline-none transition-all"
              )}
            >
              <option value="EXPENSE">Despesa</option>
              <option value="INCOME">Receita</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Cor
            </label>
            <div className="flex items-center gap-2 flex-wrap">
              {COLOR_PRESETS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setFormData({ ...formData, color })}
                  className={cn(
                    "w-8 h-8 rounded-full transition-transform",
                    formData.color === color
                      ? "ring-2 ring-offset-2 ring-blue-500 scale-110 dark:ring-offset-gray-800"
                      : "hover:scale-105"
                  )}
                  style={{ backgroundColor: color }}
                  aria-label={`Selecionar cor ${color}`}
                />
              ))}
            </div>
          </div>

          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 bg-blue-600 text-white py-2.5 rounded-xl hover:bg-blue-700 active:scale-[0.98] transition-all font-medium text-sm flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {editing ? "Atualizar" : "Criar"}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditing(null);
              }}
              className={cn(
                "px-5 py-2.5 rounded-xl text-sm font-medium transition-colors",
                "border border-gray-300 text-gray-700 hover:bg-gray-50",
                "dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-700"
              )}
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      {/* List */}
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600" />
        </div>
      ) : filteredCategories.length === 0 ? (
        <div
          className={cn(
            "rounded-2xl p-8 text-center border",
            "bg-white border-gray-200",
            "dark:bg-gray-800 dark:border-gray-700"
          )}
        >
          <div className="w-12 h-12 bg-gray-100 dark:bg-gray-700 rounded-xl flex items-center justify-center mx-auto mb-3">
            <Tag className="w-6 h-6 text-gray-400 dark:text-gray-500" />
          </div>
          <p className="text-gray-600 dark:text-gray-400 font-medium">
            Nenhuma categoria cadastrada
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredCategories.map((category) => {
            const catColor = category.color || "#6B7280";
            return (
              <div
                key={category.id}
                className={cn(
                  "rounded-2xl border p-4 transition-colors",
                  "bg-white border-gray-200",
                  "dark:bg-gray-800 dark:border-gray-700",
                  "hover:border-blue-200 dark:hover:border-blue-800"
                )}
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: `${catColor}20` }}
                  >
                    {category.type === "INCOME" ? (
                      <ArrowDownCircle
                        className="w-5 h-5"
                        style={{ color: catColor }}
                      />
                    ) : (
                      <ArrowUpCircle
                        className="w-5 h-5"
                        style={{ color: catColor }}
                      />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                      {category.name}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                      {category.type === "INCOME" ? "Receita" : "Despesa"}
                      {category._count
                        ? ` • ${category._count.transactions} transações`
                        : ""}
                    </p>
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(category);
                        setFormData({
                          name: category.name,
                          type: category.type,
                          color: catColor,
                        });
                        setShowForm(true);
                        setFeedback(null);
                      }}
                      className={cn(
                        "p-2 rounded-lg transition-colors",
                        "text-gray-400 hover:text-blue-600 hover:bg-blue-50",
                        "dark:hover:text-blue-400 dark:hover:bg-blue-900/25"
                      )}
                      aria-label={`Editar ${category.name}`}
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(category)}
                      className={cn(
                        "p-2 rounded-lg transition-colors",
                        "text-gray-400 hover:text-red-600 hover:bg-red-50",
                        "dark:hover:text-red-400 dark:hover:bg-red-900/25"
                      )}
                      aria-label={`Excluir ${category.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
