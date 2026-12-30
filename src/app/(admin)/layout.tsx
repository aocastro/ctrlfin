import { redirect } from "next/navigation";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <header className="sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b border-gray-200 dark:border-gray-700">
        <div className="px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-600 rounded-xl flex items-center justify-center">
              <span className="text-white font-bold text-sm">CF</span>
            </div>
            <span className="font-bold text-lg text-gray-900 dark:text-white">
              CtrlFin Admin
            </span>
          </div>
          <a
            href="/dashboard"
            className="text-sm text-blue-600 hover:underline"
          >
            Voltar ao app
          </a>
        </div>
      </header>
      <main className="py-6">
        {children}
      </main>
    </div>
  );
}
