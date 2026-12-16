import type { Metadata } from "next";
import { Inter } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";
import { AuthProvider } from "@/features/auth/hooks/use-auth";
import { AppHeader } from "@/features/auth/components/app-header";
import { Toaster } from "@/shared/ui/sonner";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Soclifar · Reservas",
  description: "Sistema de reservas de recursos compartidos",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="es" className={`${inter.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <AuthProvider>
          <AppHeader />
          <main className="app-main flex w-full min-w-0 flex-1 flex-col px-4 py-6 transition-[margin,width] md:px-8 md:py-8 2xl:px-12">
            {children}
          </main>
        </AuthProvider>
        <Toaster position="top-right" />
      </body>
    </html>
  );
}
