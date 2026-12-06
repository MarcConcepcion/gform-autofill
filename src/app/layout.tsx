import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "FormPulse — Optical Google Form Auto-Filler",
  description:
    "Analyze Google Form structures, configure smart or fixed overrides, and run rule-aware batch submissions with live telemetry.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#04060c] text-slate-100 selection:bg-cyan-400/30 selection:text-cyan-100 overflow-x-hidden">
        {children}
      </body>
    </html>
  );
}
