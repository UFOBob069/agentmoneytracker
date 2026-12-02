import PartnerDesk from "./PartnerDesk";
import styles from "./partners.module.css";

export const metadata = {
  title: "Closing Circle partner program | Agent Money Tracker",
  description:
    "Give a real estate agent a 60-day trial and earn 15% of their subscription payments for life. Join the Closing Circle for free.",
  alternates: { canonical: "/partners" },
};
export default function Partners() {
  return (
    <main className={styles.page}>
      <section className={styles.hero}>
        <div>
          <p className="eyebrow">Agent Money Tracker partner program</p>
          <h1>Closing Circle</h1>
          <p className={styles.lead}>
            Know an agent who tracks commissions in a spreadsheet? Give them 60
            days to try a better way. Earn{" "}
            <strong>15% of every subscription payment</strong> for as long as
            they pay.
          </p>
          <a href="#join" className="action">
            Get my partner link →
          </a>
          <small>
            Free to join. Open to agents with or without a subscription.
          </small>
        </div>
        <aside className={styles.statement}>
          <h2>What your referrals could earn</h2>
          <div>
            <span>10 annual subscribers</span>
            <strong>
              $75 <small>/ year</small>
            </strong>
          </div>
          <div>
            <span>100 annual subscribers</span>
            <strong>
              $750 <small>/ year</small>
            </strong>
          </div>
          <p>
            Examples assume each agent pays $49.99 for a full year. Actual
            earnings depend on payments, discounts and refunds.
          </p>
        </aside>
      </section>
      <section className={styles.details}>
        <article>
          <h2>Give an extra month</h2>
          <p>
            Your link gives eligible new subscribers 60 days free instead of 30.
            A card is required at checkout. They can cancel in Settings before
            the trial ends.
          </p>
        </article>
        <article>
          <h2>Earn on renewals</h2>
          <p>
            Share your link in an email or your office chat. When an agent pays,
            you earn 15%. The connection carries over when they switch plans or
            come back.
          </p>
        </article>
        <article>
          <h2>Help shape the product</h2>
          <p>
            Partners get a direct line to the team. Product suggestions from the
            Circle get priority review, from commission splits to the expenses
            agents miss.
          </p>
        </article>
      </section>
      <section id="join" className={styles.desk}>
        <PartnerDesk />
      </section>
      <details className={styles.terms}>
        <summary>Referral and payout terms</summary>
        <p>
          The first valid partner link used in the same browser is remembered
          for 90 days. Attribution locks when a new subscriber opens checkout.
          Existing subscribers and self-referrals do not earn commissions. A
          personal invitation may also give its recipient the longer trial.
        </p>
        <p>
          We credit 15% of collected subscription payments after discounts,
          excluding taxes, refunds and disputed amounts. Trials earn nothing
          until payment. Commissions become available after 30 days. We review
          balances monthly and arrange payment with you at your verified email.
          Later refunds adjust your balance.
        </p>
        <p>
          When sharing, tell agents you may earn a commission. Please share with
          people who would welcome your recommendation.
        </p>
      </details>
    </main>
  );
}
