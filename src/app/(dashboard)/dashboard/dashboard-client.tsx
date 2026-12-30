"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Wallet, TrendingUp, TrendingDown, AlertCircle } from "lucide-react";

interface Family {
  id: string;
  name: string;
  description: string | null;
  members: Array<{
    user: {
      id: string;
      name: string | null;
      email: string;
    };
  }>;
  accounts: Array<{
    id: string;
    name: string;
    type: string;
    balance: string;
    color: string;
  }>;
}

export default function DashboardClient({ userId }: { userId: string }) {
  const [families, setFamilies] = useState<Family[]>([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    fetch("/api/families")
      .then((res) => res.json())
      .then((data) => {
        setFamilies(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const totalBalance = families.reduce(
    (sum, f) =>
      sum +
      f.accounts.reduce((accSum, a) => accSum + Number(a.balance), 0),
    0
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (families.length === 0) {
    return (
      <div className="px-4">
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-700 p-8 text-center">
          <Wallet className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
            Bem-vindo ao CtrlFin!
          </h2>
          <p className="text-gray-600 dark:text-gray-400 mb-6">
            Crie sua primeira família para começar a controlar suas finanças
          </p>
          <button
            onClick={() => router.push("/family")}
            className="inline-flex items-center gap-2 bg-blue-600 text-white px-6 py-3 rounded-xl font-medium hover:bg-blue-700 transition-colors"
          >
            <Plus className="w-5 h-5" />
            Criar Família
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="px-4 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          Dashboard
        </h1>
        <p className="text-gray-600 dark:text-gray-400 mt-1">
          Visão geral das suas finanças
        </p>
      </div>

      {/* Balance Card */}
      <div className="bg-gradient-to-br from-blue-600 to-indigo-600 rounded-2xl p-6 text-white shadow-lg">
        <p className="text-blue-100 text-sm mb-1">Saldo Total</p>
        <p className="text-4xl font-bold mb-4">
          R$ {totalBalance.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
        </p>
        <div className="flex gap-4 text-sm">
          <div className="flex items-center gap-1">
            <TrendingUp className="w-4 h-4" />
            <span>{families.length} família(s)</span>
          </div>
        </div>
      </div>

      {/* Families */}
      {families.map((family) => (
        <div
          key={family.id}
          className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-700 p-6"
        >
          <div className="flex items-start justify-between mb-4">
            <div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                {family.name}
              </h3>
              {family.description && (
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                  {family.description}
                </p>
              )}
            </div>
            <Link
              href={`/family?id=${family.id}`}
              className="text-blue-600 hover:text-blue-700 text-sm font-medium"
            >
              Gerenciar
            </Link>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-600 dark:text-gray-400">
                Membros
              </span>
              <span className="font-medium text-gray-900 dark:text-white">
                {family.members.length}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-600 dark:text-gray-400">
                Contas
              </span>
              <span className="font-medium text-gray-900 dark:text-white">
                {family.accounts.length}
              </span>
            </div>
            {family.accounts.length > 0 && (
              <div className="pt-3 border-t border-gray-200 dark:border-gray-700">
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
                  Contas
                </p>
                <div className="space-y-2">
                  {family.accounts.map((account) => (
                    <div
                      key={account.id}
                      className="flex items-center justify-between"
                    >
                      <div className="flex items-center gap-2">
                        <div
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: account.color }}
                        />
                        <span className="text-sm text-gray-900 dark:text-white">
                          {account.name}
                        </span>
                      </div>
                      <span className="text-sm font-medium text-gray-900 dark:text-white">
                        R$ {Number(account.balance).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      ))}

      {/* Quick Actions */}
      <div className="grid grid-cols-2 gap-3">
        <Link
          href="/transactions"
          className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-700 p-4 flex flex-col items-center justify-center gap-2 hover:border-blue-300 dark:hover:border-blue-700 transition-colors"
        >
          <Plus className="w-6 h-6 text-blue-600" />
          <span className="text-sm font-medium text-gray-900 dark:text-white">
            Nova Transação
          </span>
        </Link>
        <Link
          href="/accounts"
          className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-700 p-4 flex flex-col items-center justify-center gap-2 hover:border-blue-300 dark:hover:border-blue-700 transition-colors"
        >
          <Wallet className="w-6 h-6 text-green-600" />
          <span className="text-sm font-medium text-gray-900 dark:text-white">
            Contas
          </span>
        </Link>
      </div>
    </div>
  );
}
