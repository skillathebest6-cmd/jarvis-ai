import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "JARVIS — MATENGBEH INNOVATION", description: "Votre assistant personnel IA bilingue, avec interaction vocale." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="fr"><body>{children}</body></html>;
}