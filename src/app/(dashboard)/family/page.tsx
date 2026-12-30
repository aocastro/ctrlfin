"use client";

import { useState, useEffect } from "react";
import {
  Plus,
  Users,
  Trash2,
  Crown,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface Family {
  id: string;
  name: string;
  description: string | null;
  members: Array<{
    id: string;
    role: string;
    user: {
      id: string;
      name: string | null;
      email: string;
    };
  }>;
}

function isAdminRole(role: string): boolean {
  return role === "ADMIN" || role === "FAMILY_ADMIN";
}

export default function FamilyClient() {
  const [families, setFamilies] = useState<Family[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [inviteEmails, setInviteEmails] = useState<Record<string, string>>({});

  const fetchFamilies = async () => {
    try {
      const res = await fetch("/api/families");
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setFamilies(data);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/families", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, description }),
    });
    if (res.ok) {
      setShowForm(false);
      setName("");
      setDescription("");
      fetchFamilies();
    }
  };

  const handleInvite = async (e: React.FormEvent, familyId: string) => {
    e.preventDefault();
    const email = (inviteEmails[familyId] || "").trim();
    if (!email) return;

    const res = await fetch(`/api/families/${familyId}/invite`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, role: "MEMBER" }),
    });

    if (res.ok) {
      setInviteEmails((prev) => ({ ...prev, [familyId]: "" }));
      alert("Convite enviado!");
    } else {
      const errData = await res.json().catch(() => ({}));
      alert(errData?.error || "Erro ao enviar convite");
    }
  };

  const handleRemove = async (familyId: string, memberId: string) => {
    if (!confirm("Remover este membro?")) return;
    const res = await fetch(`/api/families/${familyId}/members`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ memberId }),
    });
    if (res.ok) {
      fetchFamilies();
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Excluir família? Esta ação não pode ser desfeita.")) return;
    const res = await fetch(`/api/families/${id}`, { method: "DELETE" });
    if (res.ok) {
      fetchFamilies();
    }
  };

  useEffect(() => {
    fetchFamilies();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600" />
      </div>
    );
  }

  return (
    <div className="px-4 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          Famílias
        </h1>
        <button
          onClick={() => {
            setShowForm(!showForm);
            setName("");
            setDescription("");
          }}
          className={cn(
            "p-2.5 rounded-xl transition-all active:scale-90",
            "bg-blue-600 text-white hover:bg-blue-700 shadow-sm shadow-blue-600/20"
          )}
          aria-label="Nova família"
        >
          <Plus className="w-5 h-5" />
        </button>
      </div>

      {/* Create form */}
      {showForm && (
        <form
          onSubmit={handleCreate}
          className={cn(
            "rounded-2xl border p-5 space-y-3 animate-fade-in",
            "bg-white border-gray-200",
            "dark:bg-gray-800 dark:border-gray-700"
          )}
        >
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
            Nova Família
          </h3>
          <input
            type="text"
            placeholder="Nome da família"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={cn(
              "w-full px-4 py-2.5 rounded-xl border text-sm",
              "border-gray-300 bg-white text-gray-900",
              "dark:border-gray-600 dark:bg-gray-700 dark:text-white",
              "focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 outline-none transition-all"
            )}
            required
          />
          <textarea
            placeholder="Descrição (opcional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={cn(
              "w-full px-4 py-2.5 rounded-xl border text-sm resize-none",
              "border-gray-300 bg-white text-gray-900",
              "dark:border-gray-600 dark:bg-gray-700 dark:text-white",
              "focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 outline-none transition-all"
            )}
            rows={2}
          />
          <div className="flex gap-2 pt-0.5">
            <button
              type="submit"
              className="flex-1 bg-blue-600 text-white py-2.5 rounded-xl hover:bg-blue-700 active:scale-[0.98] transition-all font-medium text-sm"
            >
              Criar Família
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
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

      {/* Family list */}
      {families.length === 0 ? (
        <div
          className={cn(
            "rounded-2xl p-8 text-center border",
            "bg-white border-gray-200",
            "dark:bg-gray-800 dark:border-gray-700"
          )}
        >
          <div className="w-12 h-12 bg-gray-100 dark:bg-gray-700 rounded-xl flex items-center justify-center mx-auto mb-3">
            <Users className="w-6 h-6 text-gray-400 dark:text-gray-500" />
          </div>
          <p className="text-gray-600 dark:text-gray-400 font-medium">
            Nenhuma família cadastrada
          </p>
          <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">
            Crie uma família para começar
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {families.map((family) => (
            <div
              key={family.id}
              className={cn(
                "rounded-2xl border p-5 transition-colors",
                "bg-white border-gray-200",
                "dark:bg-gray-800 dark:border-gray-700",
                "hover:border-blue-200 dark:hover:border-blue-800"
              )}
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1 min-w-0">
                  <h3 className="text-base font-semibold text-gray-900 dark:text-white truncate">
                    {family.name}
                  </h3>
                  {family.description && (
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5 line-clamp-1">
                      {family.description}
                    </p>
                  )}
                </div>
                <button
                  onClick={() => handleDelete(family.id)}
                  className={cn(
                    "p-2 rounded-lg transition-colors shrink-0 ml-2",
                    "text-gray-400 hover:text-red-600 hover:bg-red-50",
                    "dark:hover:text-red-400 dark:hover:bg-red-900/25"
                  )}
                  aria-label="Excluir família"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {/* Members */}
              <div className="mb-4">
                <div className="flex items-center gap-1.5 mb-2.5">
                  <Users className="w-3.5 h-3.5 text-gray-400" />
                  <h4 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Membros ({family.members.length})
                  </h4>
                </div>
                <div className="space-y-1.5">
                  {family.members.map((member) => {
                    const memberIsAdmin = isAdminRole(member.role);
                    return (
                      <div
                        key={member.id}
                        className={cn(
                          "flex items-center justify-between rounded-xl px-3 py-2",
                          "bg-gray-50 dark:bg-gray-700/40"
                        )}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={cn(
                              "w-8 h-8 rounded-full flex items-center justify-center shrink-0",
                              "bg-blue-100 dark:bg-blue-900/30"
                            )}
                          >
                            <span className="text-xs font-semibold text-blue-700 dark:text-blue-300">
                              {member.user.name?.[0] ||
                                member.user.email[0].toUpperCase()}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                              {member.user.name || member.user.email}
                            </p>
                            <div className="flex items-center gap-1">
                              {memberIsAdmin && (
                                <Crown className="w-3 h-3 text-amber-500 shrink-0" />
                              )}
                              <p className="text-[11px] text-gray-500 dark:text-gray-400">
                                {memberIsAdmin ? "Administrador" : "Membro"}
                              </p>
                            </div>
                          </div>
                        </div>
                        {!memberIsAdmin && (
                          <button
                            onClick={() => handleRemove(family.id, member.id)}
                            className={cn(
                              "p-1.5 rounded-lg transition-colors shrink-0 ml-2",
                              "text-gray-400 hover:text-red-600 hover:bg-red-50",
                              "dark:hover:text-red-400 dark:hover:bg-red-900/25"
                            )}
                            aria-label="Remover membro"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Invite form */}
              <form
                onSubmit={(e) => handleInvite(e, family.id)}
                className="space-y-2"
              >
                <div className="flex gap-2">
                  <input
                    type="email"
                    placeholder="Convidar por e-mail"
                    value={inviteEmails[family.id] || ""}
                    onChange={(e) =>
                      setInviteEmails((prev) => ({
                        ...prev,
                        [family.id]: e.target.value,
                      }))
                    }
                    className={cn(
                      "flex-1 px-4 py-2.5 rounded-xl border text-sm",
                      "border-gray-300 bg-white text-gray-900",
                      "dark:border-gray-600 dark:bg-gray-700 dark:text-white",
                      "focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 outline-none transition-all"
                    )}
                    required
                  />
                  <button
                    type="submit"
                    className={cn(
                      "px-4 py-2.5 rounded-xl text-sm font-medium transition-all active:scale-95",
                      "bg-blue-600 text-white hover:bg-blue-700",
                      "shadow-sm shadow-blue-600/20"
                    )}
                  >
                    Convidar
                  </button>
                </div>
              </form>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
