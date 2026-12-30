"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";

interface FamilyOption {
  id: string;
  name: string;
}

interface AccountOption {
  id: string;
  name: string;
}

interface CategoryOption {
  id: string;
  name: string;
  type: string;
}

export default function NewTransactionPage() {
  const router = useRouter();
  const [families, setFamilies] = useState<FamilyOption[]>([]);
  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [error, setError] = useState<string>("");
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [formData, setFormData] = useState({
    familyId: "",
    accountId: "",
    categoryId: "",
    description: "",
    amount: "",
    type: "EXPENSE",
    status: "PENDING",
    dueDate: "",
    notes: "",
  });

  const loadFamilyData = useCallback(
    async (fid: string, txType: string) => {
      if (!fid) {
        setAccounts([]);
        setCategories([]);
        setFormData((prev) => ({ ...prev, accountId: "", categoryId: "" }));
        return;
      }

      try {
        const [accRes, catRes] = await Promise.all([
          fetch(`/api/accounts?familyId=${encodeURIComponent(fid)}`),
          fetch(`/api/categories?familyId=${encodeURIComponent(fid)}`),
        ]);

        const accJson = accRes.ok ? await accRes.json() : [];
        const catJson = catRes.ok ? await catRes.json() : [];
        const accList: AccountOption[] = Array.isArray(accJson) ? accJson : [];
        const catList: CategoryOption[] = Array.isArray(catJson) ? catJson : [];

        setAccounts(accList);
        setCategories(catList);

        const matchingCategories = catList.filter((c) => c.type === txType);
        const firstCategory = matchingCategories[0] ?? catList[0] ?? null;

        setFormData((prev) => ({
          ...prev,
          familyId: fid,
          accountId: accList[0]?.id ?? "",
          categoryId: firstCategory?.id ?? "",
        }));
      } catch {
        setAccounts([]);
        setCategories([]);
      }
    },
    []
  );

  useEffect(() => {
    let cancelled = false;

    const init = async () => {
      try {
        const famRes = await fetch("/api/families");
        if (!famRes.ok) return;
        const famData = await famRes.json();
        const famList: FamilyOption[] = Array.isArray(famData) ? famData : [];
        if (cancelled) return;

        setFamilies(famList);

        if (famList.length > 0 && famList[0]?.id) {
          await loadFamilyData(famList[0].id, "EXPENSE");
        }
      } catch {
        // Ignore network initialization error
      }
    };

    init();
    return () => {
      cancelled = true;
    };
  }, [loadFamilyData]);

  const filteredCategories = categories.filter((c) => c.type === formData.type);

  const handleFamilyChange = async (newFamilyId: string) => {
    setFormData((prev) => ({ ...prev, familyId: newFamilyId }));
    await loadFamilyData(newFamilyId, formData.type);
  };

  const handleTypeChange = (newType: string) => {
    const matching = categories.filter((c) => c.type === newType);
    setFormData((prev) => ({
      ...prev,
      type: newType,
      categoryId: matching[0]?.id ?? "",
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          categoryId: formData.categoryId || null,
        }),
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        setError(errBody?.error || "Não foi possível salvar a transação.");
        setSubmitting(false);
        return;
      }

      router.push("/transactions");
    } catch {
      setError("Erro de conexão ao salvar a transação.");
      setSubmitting(false);
    }
  };

  return (
    <div className="px-4 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          Nova Transação
        </h1>
        <p className="text-gray-600 dark:text-gray-400 mt-1">
          Adicione uma nova receita ou despesa
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-gray-800 rounded-2xl p-6 space-y-4 border border-gray-200 dark:border-gray-700"
      >
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-900/25 dark:text-red-300"
          >
            {error}
          </div>
        )}

        <div>
          <label
            htmlFor="familyId"
            className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
          >
            Família
          </label>
          <select
            id="familyId"
            name="familyId"
            data-testid="family-select"
            value={formData.familyId}
            onChange={(e) => handleFamilyChange(e.target.value)}
            className="w-full px-4 py-3 rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
            required
          >
            {families.length === 0 ? (
              <option value="">Selecione uma família</option>
            ) : (
              families.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))
            )}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="accountId"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
            >
              Conta
            </label>
            <select
              id="accountId"
              name="accountId"
              data-testid="account-select"
              value={formData.accountId}
              onChange={(e) =>
                setFormData({ ...formData, accountId: e.target.value })
              }
              className="w-full px-4 py-3 rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
              required
            >
              {accounts.length === 0 ? (
                <option value="">Selecione uma conta</option>
              ) : (
                accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label
              htmlFor="categoryId"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
            >
              Categoria
            </label>
            <select
              id="categoryId"
              name="categoryId"
              data-testid="category-select"
              value={formData.categoryId}
              onChange={(e) =>
                setFormData({ ...formData, categoryId: e.target.value })
              }
              className="w-full px-4 py-3 rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
            >
              {filteredCategories.length === 0 ? (
                <option value="">Sem categoria</option>
              ) : (
                filteredCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Descrição
          </label>
          <input
            type="text"
            value={formData.description}
            onChange={(e) =>
              setFormData({ ...formData, description: e.target.value })
            }
            className="w-full px-4 py-3 rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
            placeholder="Ex: Supermercado"
            required
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Tipo
            </label>
            <select
              name="type"
              value={formData.type}
              onChange={(e) => handleTypeChange(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
            >
              <option value="EXPENSE">Despesa</option>
              <option value="INCOME">Receita</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Valor
            </label>
            <input
              type="number"
              value={formData.amount}
              onChange={(e) =>
                setFormData({ ...formData, amount: e.target.value })
              }
              className="w-full px-4 py-3 rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
              placeholder="0,00"
              step="0.01"
              required
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Data de Vencimento
          </label>
          <input
            type="date"
            value={formData.dueDate}
            onChange={(e) =>
              setFormData({ ...formData, dueDate: e.target.value })
            }
            className="w-full px-4 py-3 rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Observações
          </label>
          <textarea
            value={formData.notes}
            onChange={(e) =>
              setFormData({ ...formData, notes: e.target.value })
            }
            className="w-full px-4 py-3 rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
            rows={3}
            placeholder="Observações opcionais"
          />
        </div>

        <div className="flex gap-3">
          <button
            type="submit"
            disabled={submitting}
            className="flex-1 bg-blue-600 text-white py-3 rounded-xl hover:bg-blue-700 font-medium disabled:opacity-50"
          >
            Salvar
          </button>
          <button
            type="button"
            onClick={() => router.back()}
            className="px-6 py-3 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700"
          >
            Cancelar
          </button>
        </div>
      </form>
    </div>
  );
}
