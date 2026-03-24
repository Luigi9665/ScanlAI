"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BookOpen, Home, Library, LogOut, User, LayoutDashboard, Users, ShieldCheck, Menu, X, ChevronDown, Flame } from "lucide-react";
import NavSearch from "@/components/layout/NavSearch";
import { useFullscreen } from "@/context/fullscreen-context";
import Cookies from "js-cookie";

/* ------------------------------------------------------------------ */
/* Types & helpers                                                       */
/* ------------------------------------------------------------------ */

interface AuthUser {
  name: string;
  role: string;
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function decodeToken(token: string): AuthUser | null {
  try {
    const payload = JSON.parse(atob(token.split(".")[1]));
    return {
      name: payload["http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name"] || payload.name || payload.sub || "Utente",
      role: payload["http://schemas.microsoft.com/ws/2008/06/identity/claims/role"] || payload.role || "",
    };
  } catch {
    return null;
  }
}

/** Link sempre visibili (non richiedono autenticazione) */
const publicNavLinks = [
  { href: "/", label: "Home", icon: Home },
  { href: "/library", label: "Libreria", icon: Library },
] as const;

/** Badge ruolo: colore diverso per Admin vs Editor */
const ROLE_BADGE: Record<string, { label: string; cls: string }> = {
  Admin: { label: "Admin", cls: "text-orange-400 bg-orange-500/15 border-orange-500/20" },
  Editor: { label: "Editor", cls: "text-sky-400 bg-sky-500/15 border-sky-500/20" },
};

/* ------------------------------------------------------------------ */
/* Component                                                            */
/* ------------------------------------------------------------------ */

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { isFullscreen } = useFullscreen();

  const [user, setUser] = useState<AuthUser | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Hide-on-scroll-down / show-on-scroll-up
  const [visible, setVisible] = useState(true);
  const lastScrollY = useRef(0);

  const dropdownRef = useRef<HTMLDivElement>(null);

  /* ---------- auth ---------- */
  const syncUserFromStorage = useCallback(() => {
    if (typeof window === "undefined") return;
    const token = localStorage.getItem("accessToken");
    setUser(token ? decodeToken(token) : null);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    syncUserFromStorage();
    const handleAuthChanged = () => syncUserFromStorage();
    window.addEventListener("authChanged", handleAuthChanged as EventListener);
    return () => window.removeEventListener("authChanged", handleAuthChanged as EventListener);
  }, [syncUserFromStorage]);

  /* ---------- hide on scroll down ---------- */
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      if (y < 10) {
        setVisible(true);
      } else if (y > lastScrollY.current + 4) {
        setVisible(false);
        setDropdownOpen(false);
      } else if (y < lastScrollY.current - 4) {
        setVisible(true);
      }
      lastScrollY.current = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  /* ---------- close dropdown on outside click ---------- */
  useEffect(() => {
    const handle = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, []);

  /* ---------- close mobile on route change ---------- */
  useEffect(() => {
    const timeout = setTimeout(() => {
      setMobileOpen(false);
    }, 0);
    return () => clearTimeout(timeout);
  }, [pathname]);

  /* ---------- prevent body scroll when mobile menu open ---------- */
  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  const handleLogout = useCallback(() => {
    localStorage.removeItem("accessToken");
    localStorage.removeItem("refreshToken");
    localStorage.removeItem("token");
    Cookies.remove("accessToken");
    setUser(null);
    setDropdownOpen(false);
    setMobileOpen(false);
    window.dispatchEvent(new Event("authChanged"));
    router.push("/");
  }, [router]);

  /** Può accedere alla Dashboard: Admin o Editor */
  const canAccessDashboard = user?.role === "Admin" || user?.role === "Editor";
  /** Solo Admin: accesso a Gestione Utenti e funzioni distruttive */
  const isStrictAdmin = user?.role === "Admin";
  const roleBadge = user ? (ROLE_BADGE[user.role] ?? null) : null;

  /* Hide navbar completely in fullscreen mode */
  if (isFullscreen) return null;

  return (
    <>
      {/* ─────────────────── MAIN NAV BAR ─────────────────── */}
      <header
        role="banner"
        className={`fixed top-0 left-0 right-0 z-50 transition-transform duration-300 ease-in-out will-change-transform ${
          visible ? "translate-y-0" : "-translate-y-full"
        }`}
      >
        <nav aria-label="Navigazione principale" className="bg-black/80 backdrop-blur-xl border-b border-white/5 shadow-lg shadow-black/40">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between h-16">
              {/* ── Logo ── */}
              <Link href="/" aria-label="Aithon Scan – Home" className="flex items-center gap-2.5 group flex-shrink-0">
                <div className="relative">
                  <div className="w-8 h-8 bg-orange-500 rounded-lg flex items-center justify-center shadow-lg shadow-orange-500/30 group-hover:shadow-orange-500/60 transition-all duration-300 group-hover:scale-110">
                    <BookOpen className="w-4 h-4 text-black" strokeWidth={2.5} />
                  </div>
                  <span
                    className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-orange-400 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-300 animate-pulse"
                    aria-hidden="true"
                  />
                </div>
                <span className="font-black text-lg tracking-tight select-none">
                  <span className="text-white">Aithon</span>
                  <span className="text-orange-500"> Scan</span>
                </span>
              </Link>

              {/* ── Desktop links ── */}
              <div className="hidden md:flex items-center gap-1" role="list">
                {publicNavLinks.map(({ href, label, icon: Icon }) => {
                  const active = pathname === href;
                  return (
                    <Link
                      key={href}
                      href={href}
                      role="listitem"
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                        active ? "bg-orange-500/15 text-orange-400 border border-orange-500/20" : "text-zinc-400 hover:text-white hover:bg-white/5"
                      }`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                      {label}
                    </Link>
                  );
                })}

                {/* Dashboard: visibile solo per Admin e Editor */}
                {canAccessDashboard && (
                  <Link
                    href="/dashboard"
                    role="listitem"
                    aria-current={pathname.startsWith("/dashboard") ? "page" : undefined}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                      pathname.startsWith("/dashboard")
                        ? "bg-orange-500/15 text-orange-400 border border-orange-500/20"
                        : "text-zinc-400 hover:text-white hover:bg-white/5"
                    }`}
                  >
                    <LayoutDashboard className="w-4 h-4" aria-hidden="true" />
                    Dashboard
                  </Link>
                )}

                {/* Import MangaFire: SOLO Admin */}
                {isStrictAdmin && (
                  <Link
                    href="/dashboard/import"
                    role="listitem"
                    aria-current={pathname.startsWith("/dashboard/import") ? "page" : undefined}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                      pathname.startsWith("/dashboard/import")
                        ? "bg-orange-500/15 text-orange-400 border border-orange-500/20"
                        : "text-zinc-400 hover:text-white hover:bg-white/5"
                    }`}
                  >
                    <Flame className="w-4 h-4" aria-hidden="true" />
                    Import
                  </Link>
                )}
              </div>

              {/* ── Right: search + user / login + hamburger ── */}
              <div className="flex items-center gap-2">
                {/* Search: desktop pill + mobile icon trigger */}
                <NavSearch />

                {/* Desktop user dropdown */}
                {user ? (
                  <div className="relative hidden md:block" ref={dropdownRef}>
                    <button
                      onClick={() => setDropdownOpen((p) => !p)}
                      aria-expanded={dropdownOpen}
                      aria-haspopup="menu"
                      aria-label={`Menu utente: ${user.name}`}
                      className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-zinc-700 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
                    >
                      <div
                        className="w-7 h-7 rounded-lg bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center text-xs font-bold text-black"
                        aria-hidden="true"
                      >
                        {getInitials(user.name)}
                      </div>
                      <span className="text-sm text-zinc-300 font-medium max-w-[120px] truncate">{user.name}</span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 text-zinc-500 transition-transform duration-200 ${dropdownOpen ? "rotate-180" : ""}`}
                        aria-hidden="true"
                      />
                    </button>

                    {/* Dropdown menu */}
                    <div
                      role="menu"
                      aria-label="Opzioni utente"
                      className={`absolute right-0 mt-2 w-52 bg-zinc-900/95 backdrop-blur-xl border border-zinc-800 rounded-xl shadow-2xl shadow-black/60 overflow-hidden transition-all duration-200 origin-top-right ${
                        dropdownOpen ? "opacity-100 scale-100 pointer-events-auto" : "opacity-0 scale-95 pointer-events-none"
                      }`}
                    >
                      <div className="px-3 py-2.5 border-b border-zinc-800">
                        <p className="text-xs text-zinc-500">Connesso come</p>
                        <p className="text-sm text-white font-medium truncate">{user.name}</p>
                        {roleBadge && (
                          <span className={`inline-flex items-center gap-1 mt-1 text-xs border px-2 py-0.5 rounded-full ${roleBadge.cls}`}>
                            <Flame className="w-3 h-3" aria-hidden="true" />
                            {roleBadge.label}
                          </span>
                        )}
                      </div>
                      <div className="p-1.5 flex flex-col gap-0.5">
                        <DropdownItem
                          icon={<User className="w-4 h-4" aria-hidden="true" />}
                          label="Profilo"
                          onClick={() => {
                            setDropdownOpen(false);
                            router.push("/profile");
                          }}
                        />
                        {/* Gestione Utenti: SOLO Admin (non Editor) */}
                        {isStrictAdmin && (
                          <DropdownItem
                            icon={<Users className="w-4 h-4" aria-hidden="true" />}
                            label="Gestione Utenti"
                            onClick={() => {
                              setDropdownOpen(false);
                              router.push("/dashboard/users");
                            }}
                          />
                        )}
                        <div className="h-px bg-zinc-800/60 my-1" role="separator" />
                        <DropdownItem icon={<LogOut className="w-4 h-4" aria-hidden="true" />} label="Logout" onClick={handleLogout} danger />
                      </div>
                    </div>
                  </div>
                ) : (
                  <Link
                    href="/login"
                    className="hidden md:flex items-center gap-2 px-4 py-2 bg-orange-500 hover:bg-orange-400 text-black text-sm font-bold rounded-lg transition-all duration-200 shadow-lg shadow-orange-500/20 hover:shadow-orange-500/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300"
                  >
                    Accedi
                  </Link>
                )}

                {/* Hamburger (mobile) */}
                <button
                  onClick={() => setMobileOpen((p) => !p)}
                  aria-expanded={mobileOpen}
                  aria-controls="mobile-menu"
                  aria-label={mobileOpen ? "Chiudi menu" : "Apri menu"}
                  className="md:hidden w-9 h-9 flex items-center justify-center rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
                >
                  {mobileOpen ? <X className="w-4 h-4" aria-hidden="true" /> : <Menu className="w-4 h-4" aria-hidden="true" />}
                </button>
              </div>
            </div>
          </div>
        </nav>
      </header>

      {/* ─────────────────── MOBILE FULL-SCREEN MENU ─────────────────── */}
      <div
        id="mobile-menu"
        role="dialog"
        aria-modal="true"
        aria-label="Menu di navigazione"
        className={`fixed inset-0 z-40 md:hidden transition-all duration-300 ${mobileOpen ? "visible" : "invisible"}`}
      >
        {/* Backdrop */}
        <div
          className={`absolute inset-0 bg-black/70 backdrop-blur-sm transition-opacity duration-300 ${mobileOpen ? "opacity-100" : "opacity-0"}`}
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />

        {/* Panel – slides in from right */}
        <div
          className={`absolute right-0 top-0 bottom-0 w-[min(320px,90vw)] bg-zinc-950 border-l border-zinc-800/50 flex flex-col transition-transform duration-300 ease-in-out ${
            mobileOpen ? "translate-x-0" : "translate-x-full"
          }`}
        >
          {/* Panel header */}
          <div className="flex items-center justify-between p-5 border-b border-zinc-800/50">
            <Link href="/" onClick={() => setMobileOpen(false)} className="flex items-center gap-2" aria-label="Aithon Scan – Home">
              <div className="w-7 h-7 bg-orange-500 rounded-lg flex items-center justify-center">
                <BookOpen className="w-3.5 h-3.5 text-black" aria-hidden="true" />
              </div>
              <span className="font-black text-base select-none">
                <span className="text-white">Aithon</span>
                <span className="text-orange-500"> Scan</span>
              </span>
            </Link>
            <button
              onClick={() => setMobileOpen(false)}
              aria-label="Chiudi menu"
              className="w-9 h-9 flex items-center justify-center rounded-xl text-zinc-500 hover:text-white hover:bg-white/5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Nav links */}
          <nav className="flex-1 overflow-y-auto p-4 flex flex-col gap-1" aria-label="Menu mobile">
            {publicNavLinks.map(({ href, label, icon: Icon }) => {
              const active = pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-3 px-4 py-3.5 rounded-xl text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                    active ? "bg-orange-500/15 text-orange-400 border border-orange-500/20" : "text-zinc-400 hover:text-white hover:bg-white/5"
                  }`}
                >
                  <Icon className="w-5 h-5" aria-hidden="true" />
                  {label}
                </Link>
              );
            })}

            {/* Dashboard link mobile: solo Admin / Editor */}
            {canAccessDashboard && (
              <Link
                href="/dashboard"
                onClick={() => setMobileOpen(false)}
                aria-current={pathname.startsWith("/dashboard") ? "page" : undefined}
                className={`flex items-center gap-3 px-4 py-3.5 rounded-xl text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                  pathname.startsWith("/dashboard")
                    ? "bg-orange-500/15 text-orange-400 border border-orange-500/20"
                    : "text-zinc-400 hover:text-white hover:bg-white/5"
                }`}
              >
                <LayoutDashboard className="w-5 h-5" aria-hidden="true" />
                Dashboard
              </Link>
            )}

            {/* Import MangaFire mobile: SOLO Admin */}
            {isStrictAdmin && (
              <Link
                href="/dashboard/import"
                onClick={() => setMobileOpen(false)}
                aria-current={pathname.startsWith("/dashboard/import") ? "page" : undefined}
                className={`flex items-center gap-3 px-4 py-3.5 rounded-xl text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                  pathname.startsWith("/dashboard/import")
                    ? "bg-orange-500/15 text-orange-400 border border-orange-500/20"
                    : "text-zinc-400 hover:text-white hover:bg-white/5"
                }`}
              >
                <Flame className="w-5 h-5" aria-hidden="true" />
                Import MangaFire
              </Link>
            )}
          </nav>

          {/* User area */}
          <div className="p-4 border-t border-zinc-800/50">
            {user ? (
              <div className="space-y-1">
                <div className="flex items-center gap-3 px-3 py-2.5 mb-2">
                  <div
                    className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center text-sm font-bold text-black flex-shrink-0"
                    aria-hidden="true"
                  >
                    {getInitials(user.name)}
                  </div>
                  <div>
                    <p className="text-sm text-white font-semibold">{user.name}</p>
                    {roleBadge && (
                      <span className={`inline-flex items-center gap-1 text-xs ${roleBadge.cls} border px-1.5 py-0.5 rounded-full`}>
                        <Flame className="w-3 h-3" aria-hidden="true" />
                        {roleBadge.label}
                      </span>
                    )}
                  </div>
                </div>

                <MobileNavButton
                  icon={<User className="w-4 h-4" />}
                  label="Profilo"
                  onClick={() => {
                    setMobileOpen(false);
                    router.push("/profile");
                  }}
                />
                {/* Gestione Utenti mobile: SOLO Admin */}
                {isStrictAdmin && (
                  <MobileNavButton
                    icon={<Users className="w-4 h-4" />}
                    label="Gestione Utenti"
                    onClick={() => {
                      setMobileOpen(false);
                      router.push("/dashboard/users");
                    }}
                  />
                )}
                <MobileNavButton icon={<LogOut className="w-4 h-4" />} label="Logout" onClick={handleLogout} danger />
              </div>
            ) : (
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-center gap-2 w-full px-4 py-3.5 bg-orange-500 hover:bg-orange-400 active:bg-orange-600 text-black text-sm font-bold rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300"
              >
                Accedi
              </Link>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Sub-components                                                        */
/* ------------------------------------------------------------------ */

function DropdownItem({ icon, label, onClick, danger = false }: { icon: React.ReactNode; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button
      role="menuitem"
      onClick={onClick}
      className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm w-full text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
        danger ? "text-red-400 hover:text-red-300 hover:bg-red-500/10" : "text-zinc-300 hover:text-white hover:bg-white/5"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

function MobileNavButton({ icon, label, onClick, danger = false }: { icon: React.ReactNode; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-3 px-3 py-3 rounded-xl text-sm w-full text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
        danger ? "text-red-400 hover:bg-red-500/10" : "text-zinc-400 hover:text-white hover:bg-white/5"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}
