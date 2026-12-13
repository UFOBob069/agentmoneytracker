import Link from "next/link";
import { Check } from "lucide-react";
import { plans } from "../../lib/offer";
import TeamPilot from "./TeamPilot";
import styles from "./pricing.module.css";

export const metadata = {
  title: "Pricing for real estate agents and teams | Agent Money Tracker",
  description: "Track one closing free. Compare monthly and annual plans for real estate agents or ask about sponsoring private accounts for your team.",
  alternates: { canonical: "/pricing" },
};

export default function Pricing() {
  return (
    <main className={styles.page}>
      <header>
        <p className="eyebrow">Agent Money Tracker pricing</p>
        <h1>Start with one closing.</h1>
        <p>Keep your first deal free. Upgrade when you need the whole business in view.</p>
        <a href="#teams" className="text-action">Buying for a team? See pilot pricing ↓</a>
      </header>
      <section className={styles.plans} aria-label="Individual plans">
        <article>
          <h2>Free</h2>
          <p><strong>$0</strong> / month</p>
          <ul>
            <li><Check />Unlimited commission estimates</li>
            <li><Check />One saved deal, from pending to closed</li>
            <li><Check />Personal take-home and tax dashboard</li>
          </ul>
          <Link href="/signup?free=1" data-free-placement="pricing" className={styles.button}>Track my first closing free →</Link>
          <small>No card required. No expiration.</small>
        </article>
        <article>
          <h2>Full workspace</h2>
          <p><strong>{plans.monthly.price}</strong> / month</p>
          <ul>
            <li><Check />Unlimited deals and brokerage cap tracking</li>
            <li><Check />Expenses, receipts, mileage and exports</li>
            <li><Check />Cash planning between commission checks</li>
          </ul>
          <Link href="/signup?plan=monthly" data-trial-placement="pricing_monthly" className={styles.button}>Start my free trial →</Link>
          <small>30 days free. Card required. Renews monthly. Cancel anytime.</small>
          <Link className="text-action" data-trial-placement="pricing_yearly" href="/signup?plan=yearly">Save $9.65 with {plans.yearly.price}/year →</Link>
        </article>
      </section>
      <TeamPilot />
    </main>
  );
}
