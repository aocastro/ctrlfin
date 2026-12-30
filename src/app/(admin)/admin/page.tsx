import AdminLayout from "./layout";

export default function AdminPage() {
  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            Admin
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Painel administrativo da plataforma
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 border border-gray-200 dark:border-gray-700">
            <h3 className="text-sm font-medium text-gray-600 dark:text-gray-400">
              Total de Famílias
            </h3>
            <p className="text-3xl font-bold text-gray-900 dark:text-white mt-2">
              --
            </p>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 border border-gray-200 dark:border-gray-700">
            <h3 className="text-sm font-medium text-gray-600 dark:text-gray-400">
              Total de Usuários
            </h3>
            <p className="text-3xl font-bold text-gray-900 dark:text-white mt-2">
              --
            </p>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 border border-gray-200 dark:border-gray-700">
            <h3 className="text-sm font-medium text-gray-600 dark:text-gray-400">
              Transações
            </h3>
            <p className="text-3xl font-bold text-gray-900 dark:text-white mt-2">
              --
            </p>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
