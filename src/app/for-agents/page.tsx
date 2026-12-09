import Link from "next/link";
import { Check, Route, ReceiptText, Wallet } from "lucide-react";
import DashboardDemo from "../../components/DashboardDemo";
import { customerDealCount, testimonials } from "../../lib/testimonials";
import TrialOffer from "./TrialOffer";
import ClosingExample from "./ClosingExample";
import styles from "./landing.module.css";

export const metadata = {
  title: "Know your take-home commission | Agent Money Tracker",
  description:
    "See how much of your next closing you can spend after your brokerage split, fees and tax reserve. Track real estate income, expenses and mileage with a 30-day free trial.",
  alternates: { canonical: "/for-agents" },
};

const benefits = [
  {
    Icon: Wallet,
    title: "Know what you can pay yourself.",
    copy: "Enter your brokerage split, cap and royalty. See the dollars left after fees and your tax reserve before you move money out of your business account.",
  },
  {
    Icon: ReceiptText,
    title: "See what each deal really cost.",
    copy: "Put photography, signs and staging against the deal they belong to. Keep the receipt with the expense while you still have it.",
  },
  {
    Icon: Route,
    title: "Close the books between closings.",
    copy: "Log the miles from your last showing, check upcoming bills against your next closing, and export your records for your accountant.",
  },
];

export default function Agents() {
  return (
    <main className={styles.page}>
      <section className={styles.hero} aria-labelledby="agent-headline">
        <div className={styles.heroCopy}>
          <p className={styles.kicker}>
            Commission &amp; expense tracking for real estate agents
          </p>
          <h1 id="agent-headline">
            How much of your next closing <em>is yours to keep?</em>
          </h1>
          <p className={styles.lead}>
            Reached your brokerage cap? On a $600,000 sale, see how much more of the commission stays with you. Track where
            the rest goes, what to set aside for taxes, and what’s safe to pay
            yourself.
          </p>
          <TrialOffer placement="hero" />
        </div>
        <ClosingExample />
      </section>

      <section className={styles.story} aria-labelledby="workflow-heading">
        <div className={styles.sectionInner}>
          <p className={styles.kicker}>From the closing table to tax time</p>
          <h2 data-funnel-section="features" id="workflow-heading">
            One place for the money side of being an agent.
          </h2>
          <div className={styles.benefits}>
            {benefits.map(({ Icon, title, copy }) => (
              <article key={title}>
                <Icon aria-hidden="true" size={26} strokeWidth={1.6} />
                <h3>{title}</h3>
                <p>{copy}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <div className={styles.film}>
        <DashboardDemo calculatorHref="#closing-example" />
      </div>

      <section className={styles.proof} aria-labelledby="proof-heading">
        <div className={styles.sectionInner}>
          <p className={styles.kicker}>Agent testimonials</p>
          <h2 data-funnel-section="testimonials" id="proof-heading">In agents’ own words.</h2>
          <p className="customer-deal-count">{customerDealCount}</p>
            <div className={styles.quotes}>
            {testimonials.slice(0, 2).map(({ name, role, quote }) => (
              <figure key={name}>
                <span aria-label="5 out of 5 stars" role="img">
                  ★★★★★
                </span>
                <blockquote>“{quote}”</blockquote>
                <figcaption>
                  {name} · {role}
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      <section className={styles.close} aria-labelledby="offer-heading">
        <div>
          <p className={styles.kicker}>Your first 30 days</p>
          <h2 data-funnel-section="offer" id="offer-heading">
            Bring one closing.
            <br />
            See your real numbers.
          </h2>
          <p>
            Start with your last commission statement. Enter your split and
            fees, then see how much of that check you can put toward the month
            ahead.
          </p>
          <ul>
            {[
              "Full access on either plan",
              "Cancel in Settings before renewal",
            ].map((item) => (
              <li key={item}>
                <Check size={17} aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </div>
        <TrialOffer placement="closing" />
      </section>
      <aside className={styles.partnerNote} aria-label="Closing Circle referral program">
        <p>
          Know an agent who could use this?{" "}
          <Link href="/partners">Earn 15% with Closing Circle</Link>{" "}
          on every subscription payment they make.
        </p>
      </aside>
    </main>
  );
}
