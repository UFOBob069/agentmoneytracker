import Link from "next/link";
import { companyName, ownershipNotice } from "@/lib/company";
export const metadata = {
  title: "Privacy notice | Agent Money Tracker",
  alternates: { canonical: "/privacy" },
};
export default function Page() {
  return (
    <main className="wrapper trust legal">
      <Link href="/">Agent Money Tracker</Link>
      <h1>Privacy notice</h1>
      <p>Last updated <time dateTime="2026-12-16">December 16, 2026</time></p>
      <p>
        {ownershipNotice} In this notice, “we,” “us” and “our” mean{" "}
        {companyName}, the company responsible for collecting and using
        personal information through Agent Money Tracker and Closing Circle.
      </p>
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
          records and subscription billing. {companyName} receives your
          subscription status and billing identifiers.
        </p>
      </section>
      <section>
        <h2>Closing Circle referrals</h2>
        <p>A first-party cookie remembers a referral code for 90 days. We link eligible subscriptions to their referring partner to calculate commissions. Partners see their own balances. Your contact details and deal records stay private. We use a partner’s verified email to arrange payouts.</p>
      </section>
      <section>
        <h2>Invitations and promotional offers</h2>
        <p>
          We may save your name, email address, brokerage, contact notes and
          email preferences to manage invitations. We can reserve a personal
          Closing Circle link for your email before you create an account.
          We track whether an invitation was sent, a link was claimed or a
          Stripe promotion code was redeemed.
        </p>
        <p>
          We use Resend to send invitations. It receives your email address
          and the message, including any personal link or code. You can use
          the unsubscribe link in an invitation or contact us below. We keep
          your email address and opt-out preference to prevent future invitations.
        </p>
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
          Email {companyName} for account deletion, data access or other privacy
          requests. Avoid including client financial records in support email.
        </p>
      </section>
      <a href="mailto:support@agentmoneytracker.com">
        support@agentmoneytracker.com
      </a>
    </main>
  );
}
