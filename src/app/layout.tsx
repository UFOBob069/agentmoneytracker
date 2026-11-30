import type { Metadata } from "next";

import "./globals.css";
import Funnel from "../components/Funnel";
import Header from "./Header";
import Analytics from "../components/Analytics";

export const metadata: Metadata = {
  title: "Agent Money Tracker - Real Estate Commission & Expense Tracking",
  description:
    "Track your real estate deals, commissions, expenses, and mileage. Built specifically for real estate agents to manage their financial tracking.",
  metadataBase: new URL("https://www.agentmoneytracker.com"),
  openGraph: { siteName: "Agent Money Tracker", type: "website" },
  icons: { icon: "/favicon.ico" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="brand-app min-h-screen">
        <Analytics />
        <Funnel />
        <Header>
          <div className="min-h-[80vh]">{children}</div>
        </Header>
      </body>
    </html>
  );
}
