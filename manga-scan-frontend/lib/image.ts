const BACKEND_BASE = (process.env.NEXT_PUBLIC_API_URL ?? "").replace("/api/", "");

export function toImageUrl(path: string | null | undefined): string {
  if (!path) return "";
  if (path.startsWith("http")) return path;
  return `${BACKEND_BASE}${path}`;
}
