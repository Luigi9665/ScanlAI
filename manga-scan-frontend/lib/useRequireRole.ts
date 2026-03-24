"use client";

import { jwtDecode } from "jwt-decode";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

interface JwtPayload {
  // adatta le chiavi ai tuoi claim
  role?: string | string[];
  "http://schemas.microsoft.com/ws/2008/06/identity/claims/role"?: string | string[];
  exp?: number;
}

export function useRequireAdmin() {
  const router = useRouter();

  useEffect(() => {
    const accessToken = typeof window !== "undefined" ? localStorage.getItem("accessToken") : null;
    if (!accessToken) {
      router.replace("/login");
      return;
    }

    try {
      const payload = jwtDecode<JwtPayload>(accessToken);
      const roleClaim = payload.role ?? payload["http://schemas.microsoft.com/ws/2008/06/identity/claims/role"];
      const roles = Array.isArray(roleClaim) ? roleClaim : [roleClaim];
      if (!roles.some((r) => r === "Admin")) {
        router.replace("/unauthorized");
      }
    } catch {
      router.replace("/login");
    }
  }, [router]);
}

export function useRequireEditorOrAdmin() {
  const router = useRouter();

  useEffect(() => {
    const accessToken = typeof window !== "undefined" ? localStorage.getItem("accessToken") : null;
    if (!accessToken) {
      router.replace("/login");
      return;
    }

    try {
      const payload = jwtDecode<JwtPayload>(accessToken);
      const roleClaim = payload.role ?? payload["http://schemas.microsoft.com/ws/2008/06/identity/claims/role"];

      const roles = Array.isArray(roleClaim) ? roleClaim : [roleClaim];
      const isAllowed = roles.some((r) => r === "Admin" || r === "Editor");
      if (!isAllowed) {
        router.replace("/unauthorized");
      }
    } catch {
      router.replace("/login");
    }
  }, [router]);
}
