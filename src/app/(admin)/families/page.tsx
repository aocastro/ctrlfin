import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function AdminFamiliesPage() {
  const families = await prisma.family.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      createdBy: {
        select: {
          name: true,
          email: true,
        },
      },
      _count: {
        select: {
          members: true,
          accounts: true,
          transactions: true,
        },
      },
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            Famílias
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Gerenciar famílias cadastradas ({families.length})
          </p>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 overflow-hidden">
        {families.length === 0 ? (
          <div className="p-8 text-center text-gray-600 dark:text-gray-400">
            Nenhuma família cadastrada.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 dark:bg-gray-700/50 text-xs uppercase text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-gray-700">
                <tr>
                  <th className="px-6 py-3 font-semibold">Família</th>
                  <th className="px-6 py-3 font-semibold">Criador</th>
                  <th className="px-6 py-3 font-semibold">Membros</th>
                  <th className="px-6 py-3 font-semibold">Contas</th>
                  <th className="px-6 py-3 font-semibold">Transações</th>
                  <th className="px-6 py-3 font-semibold">Criada em</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                {families.map((family) => (
                  <tr
                    key={family.id}
                    className="hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors"
                  >
                    <td className="px-6 py-4">
                      <p className="font-medium text-gray-900 dark:text-white">
                        {family.name}
                      </p>
                      {family.description && (
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                          {family.description}
                        </p>
                      )}
                    </td>
                    <td className="px-6 py-4 text-gray-600 dark:text-gray-300">
                      {family.createdBy?.name ||
                        family.createdBy?.email ||
                        "Sistema"}
                    </td>
                    <td className="px-6 py-4 text-gray-600 dark:text-gray-300">
                      {family._count.members}
                    </td>
                    <td className="px-6 py-4 text-gray-600 dark:text-gray-300">
                      {family._count.accounts}
                    </td>
                    <td className="px-6 py-4 text-gray-600 dark:text-gray-300">
                      {family._count.transactions}
                    </td>
                    <td className="px-6 py-4 text-gray-500 dark:text-gray-400">
                      {new Date(family.createdAt).toLocaleDateString("pt-BR")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
