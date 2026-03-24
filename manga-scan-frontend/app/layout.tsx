import type { Metadata } from "next";
import "./globals.css";
import { Inter } from "next/font/google";
import { ToastProvider } from "@/components/ui/toast-provider";
import Navbar from "@/components/layout/navbar";
import { FullscreenProvider } from "@/context/fullscreen-context";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Manga Scanlation Studio",
  description: "Pipeline editoriale Aithon Scan",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="it" className={inter.className}>
      <body className="text-foreground antialiased" suppressHydrationWarning>
        <FullscreenProvider>
          <ToastProvider>
            <Navbar />
            <div className="min-h-screen">{children}</div>
          </ToastProvider>
        </FullscreenProvider>
      </body>
    </html>
  );
}
