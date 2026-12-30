"use client";

import { useEffect, useState } from "react";
import { signOut } from "next-auth/react";
import { Mail, LogOut, Save } from "lucide-react";
import { cn } from "@/lib/utils";

export default function ProfileClient() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadProfile() {
      try {
        const res = await fetch("/api/users/me", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        if (active && data) {
          setName(data.name ?? "");
          setEmail(data.email ?? "");
        }
      } catch {}
    }
    loadProfile();
    return () => {
      active = false;
    };
  }, []);

  async function handleSave() {
    if (saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/users/me", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      if (res.ok) {
        const updated = await res.json();
        if (updated?.name !== undefined) {
          setName(updated.name ?? "");
        }
        setSaved(true);
        setTimeout(() => setSaved(false), 2500);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleSignOut() {
    await signOut({ callbackUrl: "/login" });
  }

  return (
    <div className="px-4 space-y-4 max-w-lg mx-auto">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
        Perfil
      </h1>

      {/* Profile card */}
      <div
        className={cn(
          "rounded-2xl border p-6",
          "bg-white border-gray-200",
          "dark:bg-gray-800 dark:border-gray-700"
        )}
      >
        <div className="flex items-center gap-4 mb-6">
          <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center shadow-sm shadow-blue-600/20 shrink-0">
            <span className="text-white text-xl font-bold">
              {name?.[0]?.toUpperCase() || "U"}
            </span>
          </div>
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white truncate">
              {name || "Usuário"}
            </h2>
            <div className="flex items-center gap-1.5 text-sm text-gray-500 dark:text-gray-400 mt-0.5">
              <Mail className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{email || "—"}</span>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
              Nome
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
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
              E-mail
            </label>
            <div
              className={cn(
                "w-full px-4 py-2.5 rounded-xl border text-sm flex items-center gap-2",
                "border-gray-200 bg-gray-50 text-gray-500",
                "dark:border-gray-700 dark:bg-gray-700/50 dark:text-gray-400"
              )}
            >
              <Mail className="w-4 h-4 shrink-0" />
              <span className="truncate">{email || "—"}</span>
            </div>
            <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
              O e-mail não pode ser alterado
            </p>
          </div>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className={cn(
              "w-full py-2.5 rounded-xl text-sm font-medium transition-all flex items-center justify-center gap-2",
              "bg-blue-600 text-white hover:bg-blue-700 active:scale-[0.98]",
              saved && "bg-green-600 hover:bg-green-700"
            )}
          >
            <Save className="w-4 h-4" />
            {saved ? "Salvo!" : "Salvar Alterações"}
          </button>
        </div>
      </div>

      {/* Logout */}
      <button
        type="button"
        onClick={handleSignOut}
        className={cn(
          "w-full py-3.5 rounded-xl text-sm font-medium transition-all flex items-center justify-center gap-2",
          "bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 active:scale-[0.98]",
          "dark:bg-red-900/20 dark:text-red-400 dark:border-red-800 dark:hover:bg-red-900/30"
        )}
      >
        <LogOut className="w-4 h-4" />
        Sair da conta
      </button>
    </div>
  );
}
