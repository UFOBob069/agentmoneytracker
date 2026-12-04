import Link from "next/link";
import { Banknote, CalendarDays, Check, ReceiptText, Route } from "lucide-react";
import styles from "./FeatureShowcase.module.css";

const agentChecklist = [
  "You're a 1099 agent and nobody withholds taxes from your commission checks.",
  "Your brokerage takes a split until you hit a cap, or you pay a desk or flat fee.",
  "You've stared at a commission check and wondered what's really yours.",
  "You want to know what to set aside for April before you spend it.",
  "You track showing miles in your Notes app, a spreadsheet, or not at all.",
  "Your income comes in lumps and you want to know if your cash lasts until the next closing.",
];

export function AgentFitAndCap() {
  return (
    <section
      id="agent-fit"
      className={styles.section}
      aria-labelledby="fit-title"
    >
      <div className="wrapper">
        <h2 id="fit-title" data-reveal>Built for you if…</h2>
        <ul className={styles.checklist}>
          {agentChecklist.map(item => <li key={item}><Check aria-hidden="true" size={18} />{item}</li>)}
        </ul>
        <p className={styles.brokerages}><strong>Your split. Your cap.</strong> eXp, KW, Real, RE/MAX, independent.</p>
        <div className={styles.grid}>
          <article data-reveal className={styles.commission}>
            <div>
              <p className={styles.label}>
                <Banknote aria-hidden="true" /> Commission &amp; caps
              </p>
              <h3>Hit your cap. Keep more of your check.</h3>
              <p>
                See how much of your next commission goes to your brokerage.
                {" "}On an anniversary-based plan, your commission year starts the day you joined.
                Your cap resets on your anniversary date, not January 1.
              </p>
              <Link href="#calculator">
                Run my own numbers <span aria-hidden="true">→</span>
              </Link>
            </div>
            <figure data-reveal className={styles.cap}>
              <figcaption>$250,000 starter-home closing · 2.5% commission</figcaption>
              <dl>
                <div>
                  <dt>Brokerage share at 20%</dt>
                  <dd>$1,250</dd>
                </div>
                <div>
                  <dt>Amount left to cap</dt>
                  <dd>$500</dd>
                </div>
              </dl>
              <p>
                <strong>$750</strong> more stays with you before fees and
                taxes.
              </p>
            </figure>
          </article>
        </div>
      </div>
    </section>
  );
}

export default function FeatureShowcase() {
  return (
    <section id="features" className={styles.section} aria-labelledby="feature-title">
      <div className="wrapper">
        <p className="eyebrow">Features</p>
        <h2 id="feature-title" data-reveal>From the first showing to the next paycheck.</h2>
        <div className={styles.grid}>
          <article data-reveal className={styles.expenses}>
            <p className={styles.label}>
              <ReceiptText aria-hidden="true" /> Expenses &amp; receipts
            </p>
            <h3>Know what each listing cost.</h3>
            <p>
              Save listing receipts by deal and track MLS dues alongside them.
            </p>
            <figure data-reveal className={styles.slip}>
              <figcaption>Example listing expenses</figcaption>
              <dl>
                <div>
                  <dt>Photography</dt>
                  <dd>$225</dd>
                </div>
                <div>
                  <dt>Yard sign</dt>
                  <dd>$60</dd>
                </div>
                <div>
                  <dt>Total spent</dt>
                  <dd>$285</dd>
                </div>
              </dl>
            </figure>
            <Link href="/agent-expense-worksheet">
              Open the expense worksheet <span aria-hidden="true">→</span>
            </Link>
          </article>
          <article data-reveal className={styles.mileage}>
            <p className={styles.label}>
              <Route aria-hidden="true" /> Business mileage
            </p>
            <h3>Keep the miles from every showing.</h3>
            <p>
              Log the route and purpose of each trip. Export the miles at tax
              time.
            </p>
            <figure data-reveal className={styles.trip}>
              <figcaption>Example showing trip</figcaption>
              <p>
                <strong>18.4</strong> miles
              </p>
              <div className={styles.stops}>
                <span>Office</span>
                <span>Oak St showing</span>
              </div>
            </figure>
          </article>
          <article data-reveal className={styles.cash}>
            <p className={styles.label}>
              <CalendarDays aria-hidden="true" /> Cash planning
            </p>
            <h3>Feast or famine? Plan the gap between checks.</h3>
            <p>
              Compare your balance today with the bills due before your next
              check.
            </p>
            <figure data-reveal className={styles.forecast}>
              <figcaption>Example cash forecast</figcaption>
              <dl>
                <div>
                  <dt>Cash today</dt>
                  <dd>$2,400</dd>
                </div>
                <div>
                  <dt>Bills before closing</dt>
                  <dd>−$950</dd>
                </div>
                <div>
                  <dt>Cash left</dt>
                  <dd>$1,450</dd>
                </div>
              </dl>
            </figure>
            <Link href="/for-agents">
              Explore the agent workflow <span aria-hidden="true">→</span>
            </Link>
          </article>
        </div>
      </div>
    </section>
  );
}
