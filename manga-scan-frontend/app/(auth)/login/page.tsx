"use client";

import { useState, useEffect } from "react";
import axios from "axios";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/authStore";
import { axiosInstance } from "@/lib/axios";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Loader2, AlertTriangle, CheckCircle, Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import Cookies from "js-cookie";

// ==========================================
// SCHEMI ZOD
// ==========================================
const loginSchema = z.object({
  email: z.string().email("Inserisci un'email valida"),
  password: z.string().min(8, "La password deve avere almeno 8 caratteri"),
});

const registerSchema = z
  .object({
    firstName: z.string().min(2, "Min. 2 caratteri").max(50, "Max 50 caratteri"),
    lastName: z.string().min(2, "Min. 2 caratteri").max(50, "Max 50 caratteri"),
    userName: z.string().min(3, "Min. 3 caratteri").max(32, "Max 32 caratteri"),
    email: z.string().email("Inserisci un'email valida"),
    confirmEmail: z.string().email("Inserisci un'email valida"),
    password: z.string().min(8, "Min. 8 caratteri").regex(/[A-Z]/, "Almeno una maiuscola").regex(/[a-z]/, "Almeno una minuscola"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.email === data.confirmEmail, { message: "Le email non coincidono", path: ["confirmEmail"] })
  .refine((data) => data.password === data.confirmPassword, { message: "Le password non coincidono", path: ["confirmPassword"] });

type LoginFormValues = z.infer<typeof loginSchema>;
type RegisterFormValues = z.infer<typeof registerSchema>;

// ==========================================
// COMPONENTE PRINCIPALE (LAYOUT FISSO)
// ==========================================
export default function AuthPage() {
  const [mode, setMode] = useState<"login" | "register">("login");

  return (
    <div className="flex min-h-screen text-foreground w-full bg-background overflow-hidden">
      {/* Colonna Form (Metà Sinistra) */}
      <div className={`flex flex-col justify-center px-8 sm:px-16 md:px-24 lg:w-1/2 xl:px-32 transition-all duration-500 ease-in-out`}>
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8">
            <h1 className="text-4xl font-extrabold tracking-tight">
              Manga <span className="text-primary">Studio</span>
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {mode === "login" ? "Inserisci le tue credenziali per accedere al pannello editor." : "Crea un account per iniziare a lavorare sui capitoli."}
            </p>
          </div>

          <div className="bg-secondary/20 p-6 sm:p-8 rounded-2xl border border-border shadow-2xl relative min-h-[420px] transition-all">
            {/* Renderizziamo condizionalmente il Form senza animazioni assolute che spaccano tutto */}
            {mode === "login" ? <LoginForm /> : <RegisterForm onRegistered={() => setMode("login")} />}

            {/* Toggle Switch */}
            <div className="mt-6 pt-6 border-t border-border flex flex-col items-center gap-2 text-sm">
              <span className="text-muted-foreground">{mode === "login" ? "Non hai ancora un account?" : "Hai già un account?"}</span>
              <button
                type="button"
                onClick={() => setMode(mode === "login" ? "register" : "login")}
                className="font-bold text-primary hover:text-primary/80 transition-colors"
              >
                {mode === "login" ? "Registrati ora" : "Accedi al tuo account"}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Colonna Immagine Decorativa (Metà Destra) */}
      <div className="hidden lg:flex lg:w-1/2 items-center justify-center bg-black relative overflow-hidden border-l border-border">
        {/* Glow arancione di sfondo */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(234,88,12,0.15)_0%,transparent_70%)] z-0" />

        <div className="z-10 text-center space-y-4 max-w-lg px-8">
          <h2 className="text-4xl font-black italic text-white/90 uppercase tracking-widest leading-tight">
            We build the worlds <br /> <span className="text-transparent bg-clip-text bg-gradient-to-r from-orange-500 to-amber-300">you love to read.</span>
          </h2>
          <div className="w-24 h-1.5 bg-primary mx-auto rounded-full shadow-[0_0_15px_rgba(234,88,12,0.8)] mt-6" />
        </div>
      </div>
    </div>
  );
}

// ==========================================
// FORM DI LOGIN
// ==========================================
function LoginForm() {
  const router = useRouter();
  const setToken = useAuthStore((state) => state.setToken);
  const [globalError, setGlobalError] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginFormValues) => {
    setGlobalError("");
    try {
      const response = await axiosInstance.post("/Auth/login", data);
      if (response.data.accessToken) {
        localStorage.setItem("accessToken", response.data.accessToken);
        if (response.data.refreshToken) {
          localStorage.setItem("refreshToken", response.data.refreshToken);
        }

        Cookies.set("accessToken", response.data.accessToken, { secure: true, sameSite: "strict" });

        setToken(response.data.accessToken);
        if (typeof window !== "undefined") {
          window.dispatchEvent(new Event("authChanged"));
        }
        router.push("/");
      }
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        const data = err.response?.data;

        const explicitMessage = typeof data === "object" && data !== null && ("Message" in data || "message" in data) ? data.Message || data.message : null;

        setGlobalError(explicitMessage || "Email o password errate.");
      } else {
        setGlobalError("Si è verificato un errore imprevisto.");
      }
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {globalError && (
        <div className="border border-red-500/50 bg-red-500/10 p-3 rounded-lg flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-red-500 shrink-0" />
          <p className="text-xs text-red-500 font-medium">{globalError}</p>
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          type="email"
          placeholder="mario@mangascan.com"
          className={`h-11 bg-background/50 ${errors.email ? "border-red-500/50" : ""}`}
          {...register("email")}
        />
        {errors.email && <span className="text-[10px] text-red-500">{errors.email.message}</span>}
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label htmlFor="password">Password</Label>
          <Link href="/forgot-password" className="text-[10px] text-primary hover:underline">
            Password dimenticata?
          </Link>
        </div>
        <div className="relative">
          <Input
            id="password"
            type={showPassword ? "text" : "password"}
            className={`h-11 pr-10 bg-background/50 ${errors.password ? "border-red-500/50" : ""}`}
            {...register("password")}
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-white"
          >
            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
        {errors.password && <span className="text-[10px] text-red-500">{errors.password.message}</span>}
      </div>

      <Button type="submit" className="w-full h-11 text-sm font-bold mt-2" disabled={isSubmitting}>
        {isSubmitting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin mr-2" /> Accesso in corso...
          </>
        ) : (
          "Accedi"
        )}
      </Button>
    </form>
  );
}

// ==========================================
// FORM DI REGISTRAZIONE
// ==========================================
function RegisterForm({ onRegistered }: { onRegistered: () => void }) {
  const [globalError, setGlobalError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [usernameAvailable, setUsernameAvailable] = useState<boolean | null>(null);
  const [emailAvailable, setEmailAvailable] = useState<boolean | null>(null);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
  });

  const watchUsername = useWatch({ control, name: "userName" });
  const watchEmail = useWatch({ control, name: "email" });

  useEffect(() => {
    if (!watchUsername || watchUsername.length < 3) return;
    const timeoutId = setTimeout(async () => {
      try {
        const res = await axiosInstance.get(`/Auth/checkUsername?username=${encodeURIComponent(watchUsername)}`);
        setUsernameAvailable(res.data.available);
      } catch {
        setUsernameAvailable(null);
      }
    }, 500);
    return () => clearTimeout(timeoutId);
  }, [watchUsername]);

  useEffect(() => {
    if (!watchEmail || !watchEmail.includes("@")) return;
    const timeoutId = setTimeout(async () => {
      try {
        const res = await axiosInstance.get(`/Auth/checkEmail?email=${encodeURIComponent(watchEmail)}`);
        setEmailAvailable(res.data.available);
      } catch {
        setEmailAvailable(null);
      }
    }, 500);
    return () => clearTimeout(timeoutId);
  }, [watchEmail]);

  const onSubmit = async (data: RegisterFormValues) => {
    setGlobalError("");
    setSuccessMsg("");

    if (usernameAvailable === false) return setGlobalError("L'username non è disponibile.");
    if (emailAvailable === false) return setGlobalError("Questa email è già in uso.");

    try {
      const res = await axiosInstance.post("/Auth/register", data);
      setSuccessMsg(res.data.message || "Registrazione completata! Controlla l'email per attivare l'account.");
      setTimeout(() => onRegistered(), 3000);
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setGlobalError(err.response?.data?.message || "Errore durante la registrazione. Riprova.");
      } else {
        setGlobalError("Si è verificato un errore imprevisto.");
      }
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
      {globalError && (
        <div className="p-2 bg-red-500/10 border border-red-500/50 rounded text-red-500 text-xs flex items-center gap-2">
          <AlertTriangle className="w-3 h-3 shrink-0" />
          {globalError}
        </div>
      )}
      {successMsg && (
        <div className="p-2 bg-emerald-500/10 border border-emerald-500/50 rounded text-emerald-500 text-xs flex items-center gap-2">
          <CheckCircle className="w-3 h-3 shrink-0" />
          {successMsg}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label className="text-[10px]">Nome</Label>
          <Input className={`h-9 text-xs bg-background/50 ${errors.firstName ? "border-red-500/50" : ""}`} {...register("firstName")} />
          {errors.firstName && <span className="text-[10px] text-red-500">{errors.firstName.message}</span>}
        </div>
        <div>
          <Label className="text-[10px]">Cognome</Label>
          <Input className={`h-9 text-xs bg-background/50 ${errors.lastName ? "border-red-500/50" : ""}`} {...register("lastName")} />
          {errors.lastName && <span className="text-[10px] text-red-500">{errors.lastName.message}</span>}
        </div>
      </div>

      <div>
        <div className="flex justify-between items-end">
          <Label className="text-[10px]">Username</Label>
          {usernameAvailable === false && <span className="text-[10px] text-red-500">In uso</span>}
          {usernameAvailable === true && <span className="text-[10px] text-emerald-500">Disponibile</span>}
        </div>
        <Input className={`h-9 text-xs bg-background/50 ${errors.userName ? "border-red-500/50" : ""}`} {...register("userName")} />
        {errors.userName && <span className="text-[10px] text-red-500">{errors.userName.message}</span>}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <div className="flex justify-between items-end">
            <Label className="text-[10px]">Email</Label>
            {emailAvailable === false && <span className="text-[10px] text-red-500">In uso</span>}
          </div>
          <Input type="email" className={`h-9 text-xs bg-background/50 ${errors.email ? "border-red-500/50" : ""}`} {...register("email")} />
          {errors.email && <span className="text-[10px] text-red-500">{errors.email.message}</span>}
        </div>
        <div>
          <Label className="text-[10px]">Conferma Email</Label>
          <Input type="email" className={`h-9 text-xs bg-background/50 ${errors.confirmEmail ? "border-red-500/50" : ""}`} {...register("confirmEmail")} />
          {errors.confirmEmail && <span className="text-[10px] text-red-500">{errors.confirmEmail.message}</span>}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="relative">
          <Label className="text-[10px]">Password</Label>
          <Input
            type={showPwd ? "text" : "password"}
            className={`h-9 text-xs pr-8 bg-background/50 ${errors.password ? "border-red-500/50" : ""}`}
            {...register("password")}
          />
          <button type="button" onClick={() => setShowPwd(!showPwd)} className="absolute right-2 top-[22px] text-muted-foreground hover:text-white">
            {showPwd ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          </button>
          {errors.password && <span className="text-[10px] text-red-500">{errors.password.message}</span>}
        </div>
        <div>
          <Label className="text-[10px]">Conferma Pwd</Label>
          <Input
            type={showPwd ? "text" : "password"}
            className={`h-9 text-xs bg-background/50 ${errors.confirmPassword ? "border-red-500/50" : ""}`}
            {...register("confirmPassword")}
          />
          {errors.confirmPassword && <span className="text-[10px] text-red-500">{errors.confirmPassword.message}</span>}
        </div>
      </div>

      <Button
        type="submit"
        variant="secondary"
        className="w-full h-10 text-xs font-bold mt-2"
        disabled={isSubmitting || usernameAvailable === false || emailAvailable === false}
      >
        {isSubmitting ? (
          <>
            <Loader2 className="w-3 h-3 animate-spin mr-2" /> Creazione...
          </>
        ) : (
          "Crea Account"
        )}
      </Button>
    </form>
  );
}
