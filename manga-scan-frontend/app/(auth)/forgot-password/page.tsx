"use client";

import { useState } from "react";
import axios from "axios";
import { axiosInstance } from "@/lib/axios";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Mail, ArrowLeft, Loader2, CheckCircle } from "lucide-react";
import Link from "next/link";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;

    setStatus("loading");
    try {
      const res = await axiosInstance.post("/Auth/forgot-password", { email });
      setStatus("success");
      setMessage(res.data.message || "Istruzioni inviate all'indirizzo fornito.");
    } catch (err: unknown) {
      setStatus("error");
      if (axios.isAxiosError(err)) {
        setMessage(err.response?.data?.message || "Si è verificato un errore. Riprova.");
      } else {
        setMessage("Errore imprevisto.");
      }
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-sm bg-secondary/20 p-8 rounded-2xl border border-border shadow-2xl">
        <Link href="/login" className="inline-flex items-center text-xs text-muted-foreground hover:text-white mb-6 transition-colors">
          <ArrowLeft className="w-3 h-3 mr-1" /> Torna al Login
        </Link>

        <h1 className="text-2xl font-bold mb-2">Password dimenticata?</h1>
        <p className="text-sm text-muted-foreground mb-6">Inserisci l&apos;email associata al tuo account per ricevere un link di ripristino.</p>

        {status === "success" ? (
          <div className="text-center p-6 border border-emerald-500/20 bg-emerald-500/10 rounded-xl">
            <CheckCircle className="w-12 h-12 text-emerald-500 mx-auto mb-3" />
            <p className="text-emerald-400 font-medium">{message}</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Indirizzo Email</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="pl-9 bg-background/50"
                  placeholder="you@example.com"
                />
              </div>
            </div>
            {status === "error" && <p className="text-xs text-red-500 font-medium">{message}</p>}
            <Button type="submit" className="w-full font-bold" disabled={status === "loading"}>
              {status === "loading" ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : "Invia Link"}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
