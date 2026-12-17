import Link from "next/link";
import { companyName, ownershipNotice } from "@/lib/company";
export const metadata = {
  title: "Terms of use | Agent Money Tracker",
  alternates: { canonical: "/terms" },
};
export default function Page() {
  return (
    <main className="wrapper trust legal">
      <Link href="/">Agent Money Tracker</Link>
      <h1>Terms of use</h1>
      <p>Last updated <time dateTime="2026-12-16">December 16, 2026</time></p>
      <p>
        {ownershipNotice} These terms are an agreement between you and{" "}
        {companyName} (“we,” “us,” or “our”) for your use of the website,
        workspace and subscription services. Our{" "}
        <Link href="/privacy">privacy notice</Link> explains how we handle
        personal information.
      </p>
      <section>
        <h2>Using your workspace</h2>
        <p>
          Agent Money Tracker provides tools to record real estate deals, plan
          expenses and estimate take-home income. Keep your sign-in information
          secure and only upload information you are authorized to use.
        </p>
      </section>
      <section>
        <h2>Our software and your records</h2>
        <p>
          {companyName} owns Agent Money Tracker. The software, design and
          content we provide belong to us or our licensors. Using the service
          does not transfer those rights to you.
        </p>
        <p>
          Uploading records, receipts or other materials does not give us
          ownership of them. You authorize us to store, process and display
          them to provide the service.
        </p>
      </section>
      <section>
        <h2>Trial, renewal and cancellation</h2>
        <p>
          {companyName} provides your subscription. Stripe processes payments for us.
        </p>
        <p>
          Unlimited estimates and one saved closing are free without a card. A card is required for the optional 30-day trial of the full workspace (60 days for eligible referrals). After the trial, the plan you
          select renews at $4.97 per month or $49.99 per year until canceled.
          Open Settings → Billing to manage or cancel your subscription. Cancel
          before renewal to avoid the next charge.
        </p>
      </section>
      <section>
        <h2>Closing Circle</h2>
        <p>
          {companyName} runs the Closing Circle partner program. If you join,
          the <Link href="/partners#referral-terms">referral and payout terms</Link>{" "}
          also apply to your participation.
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
          Contact {companyName} if you need help accessing your account, correcting a
          billing issue or understanding these terms.
        </p>
      </section>
      <a href="mailto:support@agentmoneytracker.com">
        support@agentmoneytracker.com
      </a>
    </main>
  );
}
