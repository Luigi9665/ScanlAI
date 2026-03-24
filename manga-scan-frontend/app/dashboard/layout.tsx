"use client";

import type { ReactNode } from "react";
import { useRequireEditorOrAdmin } from "@/lib/useRequireRole";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  useRequireEditorOrAdmin();
  return <>{children}</>;
}
