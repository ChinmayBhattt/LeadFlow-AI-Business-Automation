import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "LeadFlow AI — Business Lead Management & Automation",
    template: "%s | LeadFlow AI",
  },
  description:
    "Modern B2B lead management CRM powered by Next.js, FastAPI, Google Gemini AI, Excel automation, follow-up reminders, Resend, Gmail, Google Sheets, and Telegram alerts.",
  keywords: [
    "LeadFlow AI",
    "lead management system",
    "B2B CRM",
    "AI sales automation",
    "Gemini AI",
    "Next.js CRM",
    "FastAPI CRM",
    "follow-up reminders",
  ],
  authors: [{ name: "Chinmay Bhatt" }],
  creator: "Chinmay Bhatt",
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: SITE_URL,
    siteName: "LeadFlow AI",
    title: "LeadFlow AI — Business Lead Management & Automation",
    description:
      "Manage leads, analyze customer requirements with Gemini AI, automate follow-ups, import/export Excel, and send approved emails from one clean workspace.",
  },
  twitter: {
    card: "summary_large_image",
    title: "LeadFlow AI — Business Lead Management & Automation",
    description:
      "AI-powered B2B lead management system built with Next.js, TypeScript, Tailwind CSS, FastAPI, and Google Gemini.",
  },
  robots: {
    index: true,
    follow: true,
  },
  alternates: {
    canonical: "/",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-screen bg-slate-50/50 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
