import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }
  if ((session.user as { role?: string }).role !== "ADMIN") {
    redirect("/dashboard");
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <header className="sticky top-0 z-40 bg-white/80 dark:bg-gray-900/80 backdrop-blur-md border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-6xl mx-auto px-4 py-2.5 sm:py-0 sm:h-14 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <Link href="/admin" className="flex items-center gap-2 shrink-0">
            <div className="w-8 h-8 bg-blue-600 rounded-xl flex items-center justify-center">
              <span className="text-white font-bold text-sm">CF</span>
            </div>
            <span className="font-bold text-base sm:text-lg text-gray-900 dark:text-white">
              CtrlFin Admin
            </span>
          </Link>
          <Link
            href="/dashboard"
            className="sm:order-3 text-xs sm:text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline shrink-0"
          >
            Voltar ao app
          </Link>
          <nav className="w-full sm:w-auto sm:order-2 flex items-center gap-4 text-xs sm:text-sm font-medium border-t border-gray-100 dark:border-gray-800 pt-2 sm:border-0 sm:pt-0">
            <Link
              href="/admin"
              className="text-gray-600 hover:text-blue-600 dark:text-gray-300 dark:hover:text-blue-400 transition-colors"
            >
              Painel
            </Link>
            <Link
              href="/users"
              className="text-gray-600 hover:text-blue-600 dark:text-gray-300 dark:hover:text-blue-400 transition-colors"
            >
              Usuários
            </Link>
            <Link
              href="/families"
              className="text-gray-600 hover:text-blue-600 dark:text-gray-300 dark:hover:text-blue-400 transition-colors"
            >
              Famílias
            </Link>
          </nav>
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-4 py-6">{children}</main>
    </div>
  );
}
