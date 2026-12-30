"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Plus, Users, Trash2, Mail, Crown } from "lucide-react";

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

export default function FamilyClient() {
  const [families, setFamilies] = useState<Family[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [selectedFamily, setSelectedFamily] = useState<string | null>(null);
  const router = useRouter();

  const fetchFamilies = async () => {
    const res = await fetch("/api/families");
    const data = await res.json();
    setFamilies(data);
    setLoading(false);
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

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetch(`/api/families/${selectedFamily}/invite`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: inviteEmail, role: "MEMBER" }),
    });
    setInviteEmail("");
    alert("Convite enviado!");
  };

  const handleRemove = async (familyId: string, memberId: string) => {
    if (!confirm("Remover este membro?")) return;
    await fetch(`/api/families/${familyId}/members`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ memberId }),
    });
    fetchFamilies();
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Excluir família? Esta ação não pode ser desfeita.")) return;
    await fetch(`/api/families/${id}`, { method: "DELETE" });
    fetchFamilies();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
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
          onClick={() => setShowForm(!showForm)}
          className="p-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700"
        >
          <Plus className="w-5 h-5" />
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="bg-white dark:bg-gray-800 rounded-2xl p-4 space-y-3">
          <input
            type="text"
            placeholder="Nome da família"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-4 py-2 rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
            required
          />
          <textarea
            placeholder="Descrição (opcional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-4 py-2 rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
            rows={2}
          />
          <div className="flex gap-2">
            <button
              type="submit"
              className="flex-1 bg-blue-600 text-white py-2 rounded-xl hover:bg-blue-700"
            >
              Criar Família
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 border border-gray-300 rounded-xl hover:bg-gray-50"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      {families.length === 0 ? (
        <div className="bg-white dark:bg-gray-800 rounded-2xl p-8 text-center">
          <Users className="w-12 h-12 text-gray-400 mx-auto mb-3" />
          <p className="text-gray-600 dark:text-gray-400">
            Nenhuma família cadastrada
          </p>
        </div>
      ) : (
        families.map((family) => (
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
              <button
                onClick={() => handleDelete(family.id)}
                className="p-2 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg"
              >
                <Trash2 className="w-4 h-4 text-red-600" />
              </button>
            </div>

            <div className="mb-4">
              <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Membros ({family.members.length})
              </h4>
              <div className="space-y-2">
                {family.members.map((member) => (
                  <div
                    key={member.id}
                    className="flex items-center justify-between p-2 bg-gray-50 dark:bg-gray-700/50 rounded-lg"
                  >
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center">
                        <span className="text-sm font-medium text-blue-600">
                          {member.user.name?.[0] || member.user.email[0].toUpperCase()}
                        </span>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-900 dark:text-white">
                          {member.user.name || member.user.email}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          {member.role === "ADMIN" ? "Administrador" : "Membro"}
                        </p>
                      </div>
                    </div>
                    {member.role !== "ADMIN" && (
                      <button
                        onClick={() => handleRemove(family.id, member.id)}
                        className="p-1 hover:bg-red-50 dark:hover:bg-red-900/20 rounded"
                      >
                        <Trash2 className="w-4 h-4 text-red-600" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <form onSubmit={handleInvite} className="space-y-2">
              <div className="flex gap-2">
                <input
                  type="email"
                  placeholder="Convidar por e-mail"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  className="flex-1 px-4 py-2 rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm"
                />
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 text-sm"
                >
                  Convidar
                </button>
              </div>
            </form>
          </div>
        ))
      )}
    </div>
  );
}
