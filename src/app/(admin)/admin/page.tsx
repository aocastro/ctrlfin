import Link from "next/link";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const [familiesCount, usersCount, transactionsCount, accountsCount] =
    await Promise.all([
      prisma.family.count(),
      prisma.user.count(),
      prisma.transaction.count(),
      prisma.financialAccount.count(),
    ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
          Admin
        </h1>
        <p className="text-gray-600 dark:text-gray-400 mt-1">
          Painel administrativo da plataforma
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          href="/families"
          className="bg-white dark:bg-gray-800 rounded-2xl p-6 border border-gray-200 dark:border-gray-700 hover:border-blue-400 transition-colors"
        >
          <h3 className="text-sm font-medium text-gray-600 dark:text-gray-400">
            Total de Famílias
          </h3>
          <p className="text-3xl font-bold text-gray-900 dark:text-white mt-2">
            {familiesCount}
          </p>
        </Link>

        <Link
          href="/users"
          className="bg-white dark:bg-gray-800 rounded-2xl p-6 border border-gray-200 dark:border-gray-700 hover:border-blue-400 transition-colors"
        >
          <h3 className="text-sm font-medium text-gray-600 dark:text-gray-400">
            Total de Usuários
          </h3>
          <p className="text-3xl font-bold text-gray-900 dark:text-white mt-2">
            {usersCount}
          </p>
        </Link>

        <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 border border-gray-200 dark:border-gray-700">
          <h3 className="text-sm font-medium text-gray-600 dark:text-gray-400">
            Transações
          </h3>
          <p className="text-3xl font-bold text-gray-900 dark:text-white mt-2">
            {transactionsCount}
          </p>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 border border-gray-200 dark:border-gray-700">
          <h3 className="text-sm font-medium text-gray-600 dark:text-gray-400">
            Contas Financeiras
          </h3>
          <p className="text-3xl font-bold text-gray-900 dark:text-white mt-2">
            {accountsCount}
          </p>
        </div>
      </div>
    </div>
  );
}
