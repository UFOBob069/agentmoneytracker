import Link from "next/link";
export const metadata = {
  title: "Terms of use | Agent Money Tracker",
  alternates: { canonical: "/terms" },
};
export default function Page() {
  return (
    <main className="wrapper trust legal">
      <Link href="/">Agent Money Tracker</Link>
      <h1>Terms of use</h1>
      <section>
        <h2>Using your workspace</h2>
        <p>
          Agent Money Tracker provides tools to record real estate deals, plan
          expenses and estimate take-home income. Keep your sign-in information
          secure and only upload information you are authorized to use.
        </p>
      </section>
      <section>
        <h2>Trial, renewal and cancellation</h2>
        <p>
          Unlimited estimates and one saved closing are free without a card. A card is required for the optional 30-day trial of the full workspace (60 days for eligible referrals). After the trial, the plan you
          select renews at $4.97 per month or $49.99 per year until canceled.
          Open Settings → Billing to manage or cancel your subscription. Cancel
          before renewal to avoid the next charge.
        </p>
      </section>
      <section>
        <h2>Estimates and exports</h2>
        <p>
          Calculations depend on the amounts, dates and rates you supply. Verify
          entries against your brokerage agreement and closing documents. Review
          tax estimates and classifications with your tax preparer before
          filing.
        </p>
      </section>
      <section>
        <h2>Questions about billing or access</h2>
        <p>
          Contact support if you need help accessing your account, correcting a
          billing issue or understanding these terms.
        </p>
      </section>
      <a href="mailto:support@agentmoneytracker.com">
        support@agentmoneytracker.com
      </a>
    </main>
  );
}
