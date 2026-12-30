import AdminLayout from "../layout";

export default function AdminFamiliesPage() {
  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            Famílias
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Gerenciar famílias cadastradas
          </p>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-2xl p-8 text-center border border-gray-200 dark:border-gray-700">
          <p className="text-gray-600 dark:text-gray-400">
            Lista de famílias em breve
          </p>
        </div>
      </div>
    </AdminLayout>
  );
}
