"use client";

import { useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import axios from "axios";
import { axiosInstance } from "@/lib/axios";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, CheckCircle, ShieldAlert, Eye, EyeOff } from "lucide-react";
import Link from "next/link";

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token");

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirm) {
      setStatus("error");
      setMessage("Le password non coincidono.");
      return;
    }
    if (password.length < 8) {
      setStatus("error");
      setMessage("La password deve essere di almeno 8 caratteri.");
      return;
    }

    setStatus("loading");
    try {
      const res = await axiosInstance.post("/Auth/reset-password", { token, newPassword: password });
      setStatus("success");
      setMessage(res.data.message || "Password modificata con successo!");
      setTimeout(() => router.push("/login"), 3000);
    } catch (err: unknown) {
      setStatus("error");
      if (axios.isAxiosError(err)) {
        setMessage(err.response?.data?.message || "Errore durante il reset. Link scaduto.");
      } else {
        setMessage("Errore imprevisto.");
      }
    }
  };

  if (!token && status !== "success") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4 text-center">
        <div className="max-w-md">
          <ShieldAlert className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h2 className="text-2xl font-bold mb-2">Link non valido</h2>
          <p className="text-muted-foreground mb-6">Il link di ripristino è mancante o scaduto.</p>
          <Link href="/forgot-password">
            <Button>Richiedi un nuovo link</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-sm bg-secondary/20 p-8 rounded-2xl border border-border shadow-2xl">
        {status === "success" ? (
          <div className="text-center">
            <CheckCircle className="w-16 h-16 text-emerald-500 mx-auto mb-4" />
            <h2 className="text-2xl font-bold mb-2">Password Aggiornata</h2>
            <p className="text-muted-foreground mb-6">{message}</p>
            <Link href="/login">
              <Button className="w-full">Vai al Login</Button>
            </Link>
          </div>
        ) : (
          <>
            <h1 className="text-2xl font-bold mb-2">Crea nuova password</h1>
            <p className="text-sm text-muted-foreground mb-6">Scegli una password forte per proteggere il tuo account.</p>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2 relative">
                <Label>Nuova Password</Label>
                <Input
                  type={showPwd ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="bg-background/50 pr-10"
                />
                <button type="button" onClick={() => setShowPwd(!showPwd)} className="absolute right-3 top-[34px] text-muted-foreground">
                  <Eye className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-2">
                <Label>Conferma Password</Label>
                <Input
                  type={showPwd ? "text" : "password"}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  required
                  className="bg-background/50"
                />
              </div>

              {status === "error" && <p className="text-xs text-red-500 font-medium">{message}</p>}

              <Button type="submit" className="w-full" disabled={status === "loading"}>
                {status === "loading" ? <Loader2 className="animate-spin" /> : "Aggiorna Password"}
              </Button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center">
          <Loader2 className="animate-spin" />
        </div>
      }
    >
      <ResetPasswordContent />
    </Suspense>
  );
}
