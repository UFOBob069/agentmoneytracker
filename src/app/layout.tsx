import Link from "next/link";
import type { Metadata } from "next";
import { companyName, ownershipNotice } from "@/lib/company";

import "./globals.css";
import Funnel from "../components/Funnel";
import Header from "./Header";
import AnalyticsBootstrap from "../components/AnalyticsBootstrap";
import Analytics from "../components/Analytics";
import { SubscriptionProvider } from "../hooks/useSubscription";

export const metadata: Metadata = {
  publisher: companyName,
  title: "Agent Money Tracker - Real Estate Commission & Expense Tracking",
  description:
    "Calculate real estate commission after your brokerage split, cap and fees. Track closings, MLS dues, mileage and expenses in one workspace for real estate agents.",
  metadataBase: new URL("https://www.agentmoneytracker.com"),
  openGraph: { siteName: "Agent Money Tracker", type: "website" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head><AnalyticsBootstrap /></head>
      <body className="brand-app min-h-screen">
        <Analytics />
        <Funnel />
        <SubscriptionProvider>
          <Header>
            <div className="min-h-[80vh]">{children}</div>
          </Header>
        </SubscriptionProvider>
        <footer className="wrapper foot">
          <span>© {new Date().getFullYear()} {companyName}</span>
          <Link href="/pricing">Pricing & teams</Link>
          <Link href="/commission-calculator#tools">Agent calculators</Link>
          <Link href="/partners">Closing Circle partners</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/#faq">FAQ</Link>
          <a href="mailto:support@agentmoneytracker.com">Contact support ↗</a>
          <span className="basis-full text-[var(--muted)]">{ownershipNotice}</span>
        </footer>
      </body>
    </html>
  );
}
