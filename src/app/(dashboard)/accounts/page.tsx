"use client";

import { useState, useEffect, useCallback } from "react";
import { Plus, Wallet, Trash2, Edit2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface Account {
  id: string;
  familyId?: string;
  name: string;
  type: string;
  balance: string;
  color: string | null;
}

const TYPE_LABELS: Record<string, string> = {
  CHECKING: "Conta Corrente",
  SAVINGS: "Poupança",
  CREDIT_CARD: "Cartão",
  CASH: "Dinheiro",
  INVESTMENT: "Investimento",
};

export default function AccountsClient() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [familyId, setFamilyId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Account | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    type: "CHECKING",
    balance: "",
    color: "#3B82F6",
  });

  const fetchAccounts = useCallback(async (fid: string, showSpinner = true) => {
    if (!fid) {
      setAccounts([]);
      setLoading(false);
      return;
    }
    if (showSpinner) {
      setLoading(true);
    }
    try {
      const res = await fetch(`/api/accounts?familyId=${encodeURIComponent(fid)}`);
      if (res.ok) {
        const data = await res.json();
        setAccounts(Array.isArray(data) ? data : []);
      } else if (showSpinner) {
        setAccounts([]);
      }
    } catch {
      if (showSpinner) {
        setAccounts([]);
      }
    } finally {
      if (showSpinner) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    const init = async () => {
      setLoading(true);
      try {
        const famRes = await fetch("/api/families");
        if (!famRes.ok) {
          if (!cancelled) {
            setAccounts([]);
            setLoading(false);
          }
          return;
        }
        const famData = await famRes.json();
        const famList = Array.isArray(famData) ? famData : [];
        if (cancelled) return;

        if (famList.length > 0 && famList[0]?.id) {
          const activeFid = famList[0].id as string;
          setFamilyId(activeFid);
          const accRes = await fetch(
            `/api/accounts?familyId=${encodeURIComponent(activeFid)}`
          );
          if (!cancelled) {
            if (accRes.ok) {
              const accData = await accRes.json();
              setAccounts(Array.isArray(accData) ? accData : []);
            } else {
              setAccounts([]);
            }
          }
        } else {
          setAccounts([]);
        }
      } catch {
        if (!cancelled) {
          setAccounts([]);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    init();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const method = editing ? "PUT" : "POST";
    const url = editing ? `/api/accounts/${editing.id}` : "/api/accounts";

    const payload = editing
      ? {
          name: formData.name,
          type: formData.type,
          balance: String(formData.balance || "0"),
          color: formData.color,
        }
      : {
          familyId,
          name: formData.name,
          type: formData.type,
          balance: String(formData.balance || "0"),
          color: formData.color,
        };

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      const saved = await res.json().catch(() => null);
      if (saved && saved.id) {
        setAccounts((prev) =>
          editing
            ? [saved, ...prev.filter((a) => a.id !== saved.id)]
            : [saved, ...prev]
        );
      }
      setShowForm(false);
      setEditing(null);
      setFormData({ name: "", type: "CHECKING", balance: "", color: "#3B82F6" });
      void fetchAccounts(familyId, false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Tem certeza que deseja excluir esta conta?")) return;
    const res = await fetch(`/api/accounts/${id}`, { method: "DELETE" });
    if (res.ok) {
      setAccounts((prev) => prev.filter((a) => a.id !== id));
      void fetchAccounts(familyId, false);
    }
  };

  return (
    <div className="px-4 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          Contas
        </h1>
        <button
          onClick={() => {
            setShowForm(!showForm);
            setEditing(null);
            setFormData({
              name: "",
              type: "CHECKING",
              balance: "",
              color: "#3B82F6",
            });
          }}
          className={cn(
            "p-2.5 rounded-xl transition-all active:scale-90",
            "bg-blue-600 text-white hover:bg-blue-700 shadow-sm shadow-blue-600/20"
          )}
          aria-label="Nova conta"
        >
          <Plus className="w-5 h-5" />
        </button>
      </div>

      {/* Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className={cn(
            "rounded-2xl border p-5 space-y-4 animate-fade-in",
            "bg-white border-gray-200",
            "dark:bg-gray-800 dark:border-gray-700"
          )}
        >
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
            {editing ? "Editar Conta" : "Nova Conta"}
          </h3>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
              Nome da conta
            </label>
            <input
              type="text"
              placeholder="Ex: Conta Corrente"
              value={formData.name}
              onChange={(e) =>
                setFormData({ ...formData, name: e.target.value })
              }
              className={cn(
                "w-full px-4 py-2.5 rounded-xl border text-sm",
                "border-gray-300 bg-white text-gray-900",
                "dark:border-gray-600 dark:bg-gray-700 dark:text-white",
                "focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 outline-none transition-all"
              )}
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
              Tipo
            </label>
            <select
              value={formData.type}
              onChange={(e) =>
                setFormData({ ...formData, type: e.target.value })
              }
              className={cn(
                "w-full px-4 py-2.5 rounded-xl border text-sm",
                "border-gray-300 bg-white text-gray-900",
                "dark:border-gray-600 dark:bg-gray-700 dark:text-white",
                "focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 outline-none transition-all"
              )}
            >
              {Object.entries(TYPE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
              Saldo inicial
            </label>
            <input
              type="number"
              placeholder="0,00"
              value={formData.balance}
              onChange={(e) =>
                setFormData({ ...formData, balance: e.target.value })
              }
              className={cn(
                "w-full px-4 py-2.5 rounded-xl border text-sm",
                "border-gray-300 bg-white text-gray-900",
                "dark:border-gray-600 dark:bg-gray-700 dark:text-white",
                "focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 outline-none transition-all"
              )}
              step="0.01"
            />
          </div>
          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              className="flex-1 bg-blue-600 text-white py-2.5 rounded-xl hover:bg-blue-700 active:scale-[0.98] transition-all font-medium text-sm"
            >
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

      {/* Loading */}
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600" />
        </div>
      ) : accounts.length === 0 ? (
        <div
          className={cn(
            "rounded-2xl p-8 text-center border",
            "bg-white border-gray-200",
            "dark:bg-gray-800 dark:border-gray-700"
          )}
        >
          <div className="w-12 h-12 bg-gray-100 dark:bg-gray-700 rounded-xl flex items-center justify-center mx-auto mb-3">
            <Wallet className="w-6 h-6 text-gray-400 dark:text-gray-500" />
          </div>
          <p className="text-gray-600 dark:text-gray-400 font-medium">
            Nenhuma conta cadastrada
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {accounts.map((account) => {
            const accColor = account.color || "#3B82F6";
            return (
              <div
                key={account.id}
                className={cn(
                  "rounded-2xl border p-4 transition-colors",
                  "bg-white border-gray-200",
                  "dark:bg-gray-800 dark:border-gray-700",
                  "hover:border-blue-200 dark:hover:border-blue-800"
                )}
              >
                <div className="flex items-center gap-3">
                  {/* Color dot + wallet icon */}
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: `${accColor}18` }}
                  >
                    <Wallet
                      className="w-5 h-5"
                      style={{ color: accColor }}
                    />
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                      {account.name}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                      {TYPE_LABELS[account.type] || account.type}
                    </p>
                  </div>

                  {/* Balance + actions */}
                  <div className="text-right shrink-0">
                    <p className="text-sm font-semibold text-gray-900 dark:text-white">
                      R${" "}
                      {Number(account.balance ?? 0).toLocaleString("pt-BR", {
                        minimumFractionDigits: 2,
                      })}
                    </p>
                    <div className="flex items-center gap-0.5 mt-1 justify-end">
                      <button
                        onClick={() => {
                          setEditing(account);
                          setFormData({
                            name: account.name,
                            type: account.type,
                            balance: String(account.balance ?? "0"),
                            color: accColor,
                          });
                          setShowForm(true);
                        }}
                        className={cn(
                          "p-1.5 rounded-lg transition-colors",
                          "text-gray-400 hover:text-blue-600 hover:bg-blue-50",
                          "dark:hover:text-blue-400 dark:hover:bg-blue-900/25"
                        )}
                        aria-label="Editar"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(account.id)}
                        className={cn(
                          "p-1.5 rounded-lg transition-colors",
                          "text-gray-400 hover:text-red-600 hover:bg-red-50",
                          "dark:hover:text-red-400 dark:hover:bg-red-900/25"
                        )}
                        aria-label="Excluir"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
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
