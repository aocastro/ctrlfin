"use client";

import { useState, useEffect, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Users, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";

interface InvitationInfo {
  email: string;
  role: string;
  expiresAt: string;
  family: {
    id: string;
    name: string;
    description: string | null;
  };
  invitedBy: {
    name: string | null;
    email: string;
  };
}

export default function InviteAcceptPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const router = useRouter();
  const [invitation, setInvitation] = useState<InvitationInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let cancelled = false;

    const loadInvite = async () => {
      setLoading(true);
      setError("");
      try {
        const res = await fetch(
          `/api/invite/accept?token=${encodeURIComponent(token)}`
        );
        const data = (await res.json().catch(() => ({}))) as {
          invitation?: InvitationInfo;
          error?: string;
        };
        if (cancelled) return;
        if (!res.ok || !data.invitation) {
          setError(data.error || "Convite inválido ou expirado.");
        } else {
          setInvitation(data.invitation);
        }
      } catch {
        if (!cancelled) {
          setError("Erro ao carregar informações do convite.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void loadInvite();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleAccept = async () => {
    setAccepting(true);
    setError("");
    try {
      const res = await fetch("/api/invite/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        message?: string;
        error?: string;
        invitation?: unknown;
      };

      if (!res.ok) {
        setError(data.error || "Não foi possível aceitar o convite.");
        return;
      }

      if (data.invitation) {
        router.push(`/register?invite=${encodeURIComponent(token)}`);
        return;
      }

      setSuccess(data.message || "Convite aceito com sucesso!");
      setTimeout(() => router.push("/dashboard"), 1500);
    } catch {
      setError("Erro de conexão ao aceitar o convite.");
    } finally {
      setAccepting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 p-4">
      <div className="w-full max-w-md bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-6 space-y-5">
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-14 h-14 bg-blue-600 rounded-2xl mb-3">
            <Users className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            Convite de Família
          </h1>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-8 gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Verificando convite...
            </p>
          </div>
        ) : success ? (
          <div className="text-center space-y-4 py-4">
            <CheckCircle2 className="w-12 h-12 text-green-500 mx-auto" />
            <p className="text-sm font-medium text-green-700 dark:text-green-400">
              {success}
            </p>
            <Link
              href="/dashboard"
              className="inline-block w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-4 rounded-xl transition-colors"
            >
              Ir para o Dashboard
            </Link>
          </div>
        ) : error && !invitation ? (
          <div className="text-center space-y-4 py-4">
            <AlertCircle className="w-12 h-12 text-red-500 mx-auto" />
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
            <Link
              href="/login"
              className="inline-block w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-4 rounded-xl transition-colors"
            >
              Ir para Login
            </Link>
          </div>
        ) : invitation ? (
          <div className="space-y-4">
            <div className="rounded-xl bg-gray-50 dark:bg-gray-700/50 p-4 space-y-2 border border-gray-200 dark:border-gray-700">
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Você foi convidado para a família
              </p>
              <p className="text-lg font-bold text-gray-900 dark:text-white">
                {invitation.family.name}
              </p>
              {invitation.family.description && (
                <p className="text-sm text-gray-600 dark:text-gray-300">
                  {invitation.family.description}
                </p>
              )}
              <p className="text-xs text-gray-500 dark:text-gray-400 pt-1">
                Convidado por:{" "}
                <span className="font-medium text-gray-700 dark:text-gray-200">
                  {invitation.invitedBy.name || invitation.invitedBy.email}
                </span>
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Perfil:{" "}
                <span className="font-medium text-gray-700 dark:text-gray-200">
                  {invitation.role === "VIEWER" ? "Visualizador" : "Membro"}
                </span>
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl text-red-600 dark:text-red-400 text-sm"
              >
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={() => void handleAccept()}
              disabled={accepting}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-4 rounded-xl transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {accepting && <Loader2 className="w-4 h-4 animate-spin" />}
              Aceitar Convite
            </button>

            <p className="text-center text-xs text-gray-500 dark:text-gray-400">
              Já tem conta?{" "}
              <Link
                href="/login"
                className="text-blue-600 dark:text-blue-400 hover:underline font-medium"
              >
                Fazer login
              </Link>
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
