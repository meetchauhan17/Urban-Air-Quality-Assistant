import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { AppShell, AppStateProvider } from "@/components/shell";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Urban Air Quality Assistant",
  description:
    "Low-emission daily routines, indoor air quality guidance, and practical smog protection for families and communities.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="antialiased">
        <AppStateProvider>
          <AppShell>{children}</AppShell>
        </AppStateProvider>
      </body>
    </html>
  );
}
