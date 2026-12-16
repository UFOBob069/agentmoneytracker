import ScrollSections from "../../components/ScrollSections";
import { companyName } from "@/lib/company";
import StoryCover from "../../components/StoryCover";
import feed from "../home-feed.module.css";
import PartnerDesk from "./PartnerDesk";
import styles from "./partners.module.css";

export const metadata = {
  title: "Closing Circle partner program | Agent Money Tracker",
  description:
    "Give agents 60 days to try Agent Money Tracker. Earn 30% of each subscription payment for as long as they stay subscribed, with no limit on referrals.",
  alternates: { canonical: "/partners" },
};
export default function Partners() {
  return (
    <ScrollSections className={styles.page}>
      <StoryCover
        image="/stories/closing-keys.webp"
        eyebrow="Agent Money Tracker partner program"
        title="Closing Circle"
      >
        <p>Give another agent 60 days free. Earn <strong>30% of every subscription payment</strong> for as long as they stay subscribed.</p>
        <a href="#join">Get my partner link <span aria-hidden="true">→</span></a>
        <small>Free to join, even without a subscription.</small>
      </StoryCover>

      <section className={feed.feed} aria-label="How referrals work">
        <article className={feed.post} data-reveal>
          <div className={styles.passFrame}>
            <div className={styles.pass}>
              <span>Closing Circle guest pass</span>
              <strong>60 days</strong>
              <span>Agent Money Tracker trial</span>
            </div>
          </div>
          <div className={feed.caption}>
            <p>What your agent gets</p>
            <h2>Give them an extra month.</h2>
            <p>Your link gives eligible new subscribers 60 days to try the workspace instead of 30. A card is required. They can cancel in Settings before the trial ends.</p>
          </div>
        </article>
        <article className={feed.post} data-reveal>
          <div className={styles.renewal}>
            <span>Your share per payment</span>
            <strong>30%</strong>
            <p>First payment <span aria-hidden="true">↗</span> Every renewal</p>
          </div>
          <div className={feed.caption}>
            <p>What you earn</p>
            <h2>One introduction can keep paying.</h2>
            <p>Earn on monthly and annual payments, with no limit on referrals. If an agent cancels and later rejoins with the same account, you earn again.</p>
          </div>
        </article>
      </section>
      <section id="join" className={styles.desk}>
        <PartnerDesk />
        <p className={styles.feedback}><strong>Have a product idea?</strong> Circle members get priority review. Send suggestions directly from your partner desk.</p>
      </section>
      <section id="referral-terms" className={styles.terms}>
        <h2>Referral and payout terms</h2>
        <p>
          {companyName} (“we”) owns Agent Money Tracker and runs Closing Circle.
          See our{" "}
          <a href="/terms">terms of use</a> and <a href="/privacy">privacy notice</a>.
        </p>
        <p>
          The first valid partner link used in the same browser is remembered
          for 90 days. Attribution locks when a new subscriber opens checkout.
          Existing subscribers and self-referrals do not earn commissions. A
          personal invitation may also give its recipient the longer trial.
        </p>
        <p>
          We credit 30% of collected subscription payments after discounts,
          excluding taxes, refunds and disputed amounts. Trials earn nothing
          until payment. Commissions become available after 30 days. We review
          balances monthly and arrange payment with you at your verified email.
          Later refunds adjust your balance.
        </p>
        <p>
          When sharing, tell agents you may earn a commission. Please share with
          people who would welcome your recommendation.
        </p>
      </section>
    </ScrollSections>
  );
}
