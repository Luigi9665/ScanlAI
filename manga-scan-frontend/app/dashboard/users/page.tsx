"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useRequireAdmin } from "@/lib/useRequireRole";
import { ArrowLeft, Users, ShieldCheck, UserX, Trash2, AlertTriangle, Loader2, Shield, UserCog } from "lucide-react";
import { axiosInstance } from "@/lib/axios";
import { useToast } from "@/components/ui/toast-provider";

// ─── Types ────────────────────────────────────────────────────────────────────

type AppRole = "User" | "Editor" | "Admin";

interface AppUser {
  id: string;
  name: string;
  email: string;
  role: AppRole;
  isBlocked: boolean;
}

// ─── Role badge config ────────────────────────────────────────────────────────

const ROLE_META: Record<AppRole, { label: string; cls: string; icon: React.ElementType }> = {
  Admin: { label: "Admin", cls: "text-orange-400 bg-orange-500/10 border-orange-500/25", icon: ShieldCheck },
  Editor: { label: "Editor", cls: "text-sky-400 bg-sky-500/10 border-sky-500/25", icon: UserCog },
  User: { label: "User", cls: "text-zinc-400 bg-zinc-800/60 border-zinc-700/40", icon: Users },
};

// ─── Delete confirm dialog ────────────────────────────────────────────────────

function DeleteConfirmDialog({ user, onConfirm, onCancel }: { user: AppUser; onConfirm: () => void; onCancel: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-5 max-w-sm w-full shadow-2xl shadow-black/60 flex flex-col gap-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center flex-shrink-0">
            <AlertTriangle className="w-4 h-4 text-red-400" />
          </div>
          <div>
            <p className="text-sm font-black text-white mb-1">Eliminare l&apos;utente?</p>
            <p className="text-xs text-zinc-500 leading-relaxed">
              <span className="text-white font-semibold">{user.name}</span> ({user.email}) verrà rimosso definitivamente. L&apos;operazione è{" "}
              <span className="text-red-400 font-semibold">irreversibile</span>.
            </p>
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="h-8 px-3 text-xs font-semibold text-zinc-400 hover:text-white bg-zinc-900 border border-zinc-800 hover:border-zinc-700 rounded-xl transition-all duration-150"
          >
            Annulla
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="h-8 px-3 text-xs font-bold text-white bg-red-600 hover:bg-red-500 rounded-xl transition-all duration-150 flex items-center gap-1.5"
          >
            <Trash2 className="w-3 h-3" />
            Sì, elimina
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function UsersPage() {
  useRequireAdmin();
  const router = useRouter();
  const { toast } = useToast();

  const [users, setUsers] = useState<AppUser[]>([]); // Array vuoto invece dei mock!
  const [isLoading, setIsLoading] = useState(true);
  const [pendingRoleChange, setPendingRoleChange] = useState<Record<string, boolean>>({});
  const [pendingBlock, setPendingBlock] = useState<Record<string, boolean>>({});
  const [deleteTarget, setDeleteTarget] = useState<AppUser | null>(null);

  // Caricamento Iniziale
  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      setIsLoading(true);
      const { data } = await axiosInstance.get<{ items: AppUser[]; totalItems: number }>("users?page=1&pageSize=50");
      setUsers(data.items);
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } };
      const msg = err.response?.data?.message ?? "Errore durante il caricamento degli utenti.";
      toast({ variant: "destructive", description: msg });
    } finally {
      setIsLoading(false);
    }
  };

  const handleRoleChange = async (userId: string, role: AppRole) => {
    setPendingRoleChange((p) => ({ ...p, [userId]: true }));
    try {
      await axiosInstance.patch(`users/${userId}/role`, { role });
      setUsers((prev) => prev.map((u) => (u.id !== userId ? u : { ...u, role })));
      toast({ description: "Ruolo aggiornato correttamente." });
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } };
      const msg = err.response?.data?.message ?? "Errore durante l'aggiornamento del ruolo.";
      toast({ variant: "destructive", description: msg });
    } finally {
      setPendingRoleChange((p) => {
        const n = { ...p };
        delete n[userId];
        return n;
      });
    }
  };

  const handleToggleBlock = async (user: AppUser) => {
    setPendingBlock((p) => ({ ...p, [user.id]: true }));
    try {
      await axiosInstance.patch(`users/${user.id}/block`, { isBlocked: !user.isBlocked });
      setUsers((prev) => prev.map((u) => (u.id !== user.id ? u : { ...u, isBlocked: !u.isBlocked })));
      toast({
        description: user.isBlocked ? "Utente sbloccato correttamente." : "Utente bloccato correttamente.",
      });
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } };
      const msg = err.response?.data?.message ?? "Errore durante l'aggiornamento dello stato utente.";
      toast({ variant: "destructive", description: msg });
    } finally {
      setPendingBlock((p) => {
        const n = { ...p };
        delete n[user.id];
        return n;
      });
    }
  };

  const handleDeleteConfirmed = async () => {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    setDeleteTarget(null);
    try {
      await axiosInstance.delete(`users/${id}`);
      setUsers((prev) => prev.filter((u) => u.id !== id));
      toast({ description: "Utente eliminato correttamente." });
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } };
      const msg = err.response?.data?.message ?? "Errore durante l'eliminazione dell'utente.";
      toast({ variant: "destructive", description: msg });
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-black via-zinc-950 to-black text-white text-[14px] leading-6">
      {/* Top accent line */}
      <div className="h-px w-full bg-gradient-to-r from-transparent via-orange-500 to-transparent" />

      {/* ── Sticky header ───────────────────────────────────────────────────── */}
      <div className="sticky top-0 z-40 bg-black/85 backdrop-blur-xl border-b border-zinc-800/50 shadow-[0_4px_30px_rgba(0,0,0,0.6)]">
        <div className="max-w-5xl mx-auto px-4 md:px-6 py-3 md:py-4 flex items-center gap-2 md:gap-3">
          <button
            type="button"
            onClick={() => router.push("/dashboard")}
            className="inline-flex items-center gap-2 h-9 px-3 rounded-xl text-xs md:text-[11px] font-semibold text-zinc-500 hover:text-white bg-zinc-900 border border-zinc-800 hover:border-zinc-700 transition-all duration-200"
          >
            <ArrowLeft className="h-4 w-4" />
            Dashboard
          </button>

          <div className="flex items-center gap-2 ml-1">
            <div className="w-8 h-8 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center">
              <Shield className="w-4 h-4 text-orange-500" />
            </div>
            <h1 className="text-sm md:text-base font-black text-white">Gestione Utenti</h1>
            <span className="text-[11px] text-zinc-600 font-medium hidden sm:inline">· Solo Admin</span>
          </div>
        </div>
      </div>

      {/* ── Content ─────────────────────────────────────────────────────────── */}
      <div className="max-w-5xl mx-auto px-4 md:px-6 py-6 md:py-8 flex flex-col gap-6">
        {/* Summary strip */}
        <div className="flex items-center gap-3 md:gap-4 text-[11px] md:text-xs text-zinc-500 flex-wrap">
          <span>
            <span className="text-white font-bold">{users.length}</span> utenti totali
          </span>
          <span>
            <span className="text-orange-400 font-bold">{users.filter((u) => u.role === "Admin").length}</span> Admin
          </span>
          <span>
            <span className="text-sky-400 font-bold">{users.filter((u) => u.role === "Editor").length}</span> Editor
          </span>
          <span>
            <span className="text-red-400 font-bold">{users.filter((u) => u.isBlocked).length}</span> bloccati
          </span>
        </div>

        {/* Table wrapper scrollabile su mobile */}
        <div className="rounded-2xl border border-zinc-800/70 overflow-hidden">
          <div className="overflow-x-auto">
            {/* Header row (solo da md in su) */}
            <div className="hidden md:grid grid-cols-[1fr_1fr_120px_90px_160px] gap-0 bg-zinc-900/80 border-b border-zinc-800/70 px-4 py-2.5 text-[10px] font-bold uppercase tracking-widest text-zinc-500">
              <span>Nome</span>
              <span>Email</span>
              <span>Ruolo</span>
              <span>Stato</span>
              <span className="text-right">Azioni</span>
            </div>

            {isLoading ? (
              // Stato: caricamento iniziale utenti
              <div className="flex flex-col items-center justify-center gap-3 py-16 bg-zinc-950/50">
                <Loader2 className="w-6 h-6 animate-spin text-orange-500" />
                <p className="text-[11px] text-zinc-500">Caricamento utenti…</p>
              </div>
            ) : users.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 py-16 bg-zinc-950/50">
                <Users className="w-8 h-8 text-zinc-800" />
                <p className="text-[11px] text-zinc-600">Nessun utente trovato.</p>
              </div>
            ) : (
              users.map((user, idx) => {
                const role = ROLE_META[user.role];
                const RoleIcon = role.icon;
                const isRolePending = !!pendingRoleChange[user.id];
                const isBlockPending = !!pendingBlock[user.id];

                return (
                  <div
                    key={user.id}
                    className={`
                      grid md:grid-cols-[1fr_1fr_120px_90px_160px]
                      grid-cols-1 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1.6fr)]
                      gap-y-2 gap-x-3
                      px-4 py-3 items-center text-[12px] md:text-[11px]
                      transition-colors duration-150 hover:bg-zinc-900/40
                      ${idx < users.length - 1 ? "border-b border-zinc-800/50" : ""}
                      ${user.isBlocked ? "opacity-50" : ""}
                    `}
                  >
                    {/* Nome */}
                    <div className="flex items-center gap-2 min-w-0 pr-3">
                      <div className="w-7 h-7 rounded-lg bg-zinc-800 border border-zinc-700/50 flex items-center justify-center flex-shrink-0 text-[11px] font-black text-zinc-400 uppercase">
                        {user.name.charAt(0)}
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="font-semibold text-white truncate text-[13px]">{user.name}</span>
                        <span className="md:hidden text-[11px] text-zinc-500 truncate">{user.email}</span>
                      </div>
                    </div>

                    {/* Email (solo desktop, su mobile è sotto il nome) */}
                    <span className="hidden md:inline text-zinc-500 text-[12px] truncate pr-3">{user.email}</span>

                    {/* Ruolo — dropdown */}
                    <div className="md:pr-3">
                      {user.role === "Admin" ? (
                        // Admin non modificabile tramite UI (richiede operazione diretta sul DB)
                        <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-lg border ${role.cls}`}>
                          <RoleIcon className="w-3 h-3" />
                          {role.label}
                        </span>
                      ) : (
                        <div className="relative">
                          {isRolePending ? (
                            <Loader2 className="w-4 h-4 animate-spin text-zinc-500" />
                          ) : (
                            <select
                              value={user.role}
                              onChange={(e) => handleRoleChange(user.id, e.target.value as AppRole)}
                              disabled={user.isBlocked}
                              className="h-7 pl-2 pr-6 text-[11px] font-bold rounded-lg border bg-zinc-900 border-zinc-700 text-zinc-300 hover:border-zinc-600 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer focus:outline-none focus:ring-1 focus:ring-orange-500/50 appearance-none"
                              style={{ backgroundImage: "none" }}
                            >
                              <option value="User">User</option>
                              <option value="Editor">Editor</option>
                            </select>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Stato */}
                    <div className="mt-1 md:mt-0">
                      {user.isBlocked ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-red-400 bg-red-500/10 border border-red-500/20 px-2 py-1 rounded-lg">
                          <UserX className="w-3 h-3" />
                          Bloccato
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-1 rounded-lg">
                          Attivo
                        </span>
                      )}
                    </div>

                    {/* Azioni */}
                    <div className="flex items-center gap-1.5 justify-end mt-2 md:mt-0">
                      {/* Block / Unblock — PATCH /api/users/{id}/block */}
                      {user.role !== "Admin" && (
                        <button
                          type="button"
                          onClick={() => handleToggleBlock(user)}
                          disabled={isBlockPending}
                          title={user.isBlocked ? "Sblocca utente" : "Blocca utente"}
                          className={`inline-flex items-center gap-1 h-7 px-2.5 text-[10px] font-semibold rounded-xl border transition-all duration-150 disabled:opacity-40 disabled:cursor-not-allowed ${
                            user.isBlocked
                              ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/20 hover:border-emerald-500/50"
                              : "text-amber-400 bg-amber-500/10 border-amber-500/20 hover:border-amber-500/50"
                          }`}
                        >
                          {isBlockPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <UserX className="w-3 h-3" />}
                          {user.isBlocked ? "Sblocca" : "Blocca"}
                        </button>
                      )}

                      {/* Delete — DELETE /api/users/{id} */}
                      {user.role !== "Admin" && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(user)}
                          title="Elimina utente"
                          className="inline-flex items-center gap-1 h-7 px-2.5 text-[10px] font-semibold text-red-400 bg-red-500/10 border border-red-500/20 hover:border-red-500/50 hover:bg-red-500/15 rounded-xl transition-all duration-150"
                        >
                          <Trash2 className="w-3 h-3" />
                          Elimina
                        </button>
                      )}

                      {user.role === "Admin" && <span className="text-[10px] text-zinc-700 italic pr-1">non modificabile</span>}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Delete confirm dialog */}
      {deleteTarget && <DeleteConfirmDialog user={deleteTarget} onConfirm={handleDeleteConfirmed} onCancel={() => setDeleteTarget(null)} />}
    </div>
  );
}
