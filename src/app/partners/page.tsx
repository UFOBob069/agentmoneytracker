import PartnerDesk from "./PartnerDesk";
import styles from "./partners.module.css";

export const metadata = {
  title: "Closing Circle partner program | Agent Money Tracker",
  description:
    "Give agents 60 days to try Agent Money Tracker. Earn 15% of each subscription payment for as long as they stay subscribed, with no limit on referrals.",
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
            Give the agents in your circle <strong>60 days free</strong> to track
            their take-home pay. When they subscribe, you earn a share every
            time they renew.
          </p>
          <a href="#join" className="action">
            Get my partner link →
          </a>
          <small>
            Free to join. Open to agents with or without a subscription.
          </small>
        </div>
        <aside className={styles.statement}>
          <h2><strong>15%</strong> of every subscription payment</h2>
          <p>Earn on the first payment and every monthly or annual renewal
            for as long as your referred agent stays subscribed.</p>
          <p className={styles.noLimit}>One link. No limit on how many agents you can refer.</p>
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
          <h2>Keep credit for your introduction</h2>
          <p>
            If an agent switches from monthly to annual billing, their next
            payment still earns you a commission. If they cancel and later
            resubscribe with the same account, you earn again.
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
