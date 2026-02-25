import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { LanguageProvider } from "@/lib/i18n/LanguageContext";
import { PeerProvider } from "@/lib/peer/PeerContext";
import { ConnectionStatus } from "@/components/ui/connection-status";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Q-Board",
  description: "Online Flipboard Quiz Tool",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-slate-50 text-slate-800`}
      >
        <LanguageProvider>
          <PeerProvider>
            {children}
            <ConnectionStatus />
          </PeerProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
