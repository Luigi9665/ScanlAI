"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { axiosInstance } from "@/lib/axios";
import axios from "axios";
import { Button } from "@/components/ui/button";
import { Loader2, CheckCircle, XCircle } from "lucide-react";
import Link from "next/link";

function ConfirmEmailContent() {
  const searchParams = useSearchParams();
  const userId = searchParams.get("userId");
  const token = searchParams.get("token");

  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!userId || !token) return;

    axiosInstance
      .post("/Auth/confirm-email", { userId, token })
      .then((res) => {
        setStatus("success");
        setMessage(res.data.message || "Email confermata! Ora puoi accedere.");
      })
      .catch((err: unknown) => {
        setStatus("error");
        if (axios.isAxiosError(err)) {
          setMessage(err.response?.data?.message || "Errore. Il link potrebbe essere scaduto.");
        } else {
          setMessage("Errore imprevisto durante la conferma.");
        }
      });
  }, [userId, token]);

  if (!userId || !token) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4 text-center">
        <div className="w-full max-w-md bg-secondary/20 p-8 rounded-2xl border border-border shadow-2xl">
          <XCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h2 className="text-2xl font-bold mb-2">Link non valido</h2>
          <p className="text-muted-foreground mb-6">Parametri mancanti nell&apos;URL di conferma.</p>
          <Link href="/login" passHref>
            <Button variant="secondary" className="w-full">
              Torna al Login
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-md bg-secondary/20 p-8 rounded-2xl border border-border shadow-2xl text-center flex flex-col items-center">
        {status === "loading" && (
          <>
            <Loader2 className="w-16 h-16 text-primary animate-spin mb-4" />
            <h2 className="text-2xl font-bold mb-2">Conferma in corso...</h2>
          </>
        )}
        {status === "success" && (
          <>
            <CheckCircle className="w-16 h-16 text-emerald-500 mb-4" />
            <h2 className="text-2xl font-bold mb-2">Email Confermata!</h2>
            <p className="text-muted-foreground mb-6">{message}</p>
            <Link href="/login" passHref>
              <Button className="w-full">Vai al Login</Button>
            </Link>
          </>
        )}
        {status === "error" && (
          <>
            <XCircle className="w-16 h-16 text-red-500 mb-4" />
            <h2 className="text-2xl font-bold mb-2">Impossibile confermare</h2>
            <p className="text-muted-foreground mb-6">{message}</p>
            <Link href="/login" passHref>
              <Button variant="secondary" className="w-full">
                Torna alla Home
              </Button>
            </Link>
          </>
        )}
      </div>
    </div>
  );
}

export default function ConfirmEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center">
          <Loader2 className="animate-spin" />
        </div>
      }
    >
      <ConfirmEmailContent />
    </Suspense>
  );
}
