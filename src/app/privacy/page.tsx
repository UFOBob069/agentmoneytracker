import Link from "next/link";
export const metadata = {
  title: "Privacy notice | Agent Money Tracker",
  alternates: { canonical: "/privacy" },
};
export default function Page() {
  return (
    <main className="wrapper trust legal">
      <Link href="/">Agent Money Tracker</Link>
      <h1>Privacy notice</h1>
      <section>
        <h2>What you enter</h2>
        <p>
          We use your sign-in details and the financial records you enter to run
          your workspace. These can include client names, property addresses,
          commission terms, mileage, expenses and uploaded receipts.
        </p>
      </section>
      <section>
        <h2>Services that process information</h2>
        <p>
          Firebase provides sign-in, database storage and receipt storage.
          Vercel hosts the site. Mapbox receives addresses you enter for
          suggestions and directions. Stripe handles payment details, customer
          records and subscription billing. Agent Money Tracker receives your
          subscription status and billing identifiers.
        </p>
      </section>
      <section>
        <h2>Closing Circle referrals</h2>
        <p>A first-party cookie remembers a referral code for 90 days. We link eligible subscriptions to their referring partner to calculate commissions. Partners see their own balances. Your contact details and deal records stay private. We use a partner’s verified email to arrange payouts.</p>
      </section>
      <section>
        <h2>Analytics and advertising</h2>
        <p>
          The site uses Google Analytics, Google Ads and Meta Pixel to measure
          visits, sections viewed, calculator and signup interactions, checkout starts, trial starts and first subscription payments.
          We may show a reminder ad to people who begin signup or checkout and have yet to start a trial.
          Google Ads and Meta can receive the first payment amount, currency and an anonymous event identifier. These services can receive browser
          identifiers, page information and conversion events.
        </p>
      </section>
      <section>
        <h2>Account and privacy requests</h2>
        <p>
          You can edit or delete individual ledger entries in your workspace.
          Email support for account deletion, data access or other privacy
          requests. Avoid including client financial records in support email.
        </p>
      </section>
      <a href="mailto:support@agentmoneytracker.com">
        support@agentmoneytracker.com
      </a>
    </main>
  );
}
