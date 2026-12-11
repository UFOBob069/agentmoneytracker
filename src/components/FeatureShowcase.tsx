import Image from "next/image";
import Link from "next/link";
import styles from "../app/home-feed.module.css";

const agentChecklist = [
  "You're a 1099 agent and nobody withholds taxes from your commission checks.",
  "Your brokerage takes a split until you hit a cap, or you pay a desk or flat fee.",
  "You've stared at a commission check and wondered what's really yours.",
  "You want to know what to set aside for April before you spend it.",
  "You track showing miles in your Notes app, a spreadsheet, or not at all.",
  "Your income comes in lumps and you want to know if your cash lasts until the next closing.",
];

export default function FeatureShowcase() {
  return (
    <section id="features" aria-label="Inside Agent Money Tracker" className={styles.feed}>
      <article id="agent-fit" className={styles.post} data-reveal>
        <Image src="/stories/cap-reached.webp" width={960} height={684} sizes="(max-width: 680px) 94vw, 500px" alt="Closing statement stamped Cap reached beside a house key" />
        <div className={styles.caption}>
          <p>Brokerage caps</p>
          <h2 data-funnel-section="cap_story">Only $500 left to cap?</h2>
          <p>On a $250,000 sale at 2.5%, a 20% split would cost $1,250. With $500 left to cap, you keep an extra <strong>$750</strong> before fees and taxes.</p>
          <details><summary>How cap resets work</summary><p>On an anniversary-based plan, your cap resets on your anniversary date, not January 1. Enter your own brokerage terms.</p></details>
        </div>
      </article>
      <article className={styles.post} data-reveal>
        <div className={styles.receiptFrame}>
          <figure className={styles.receipt}>
            <figcaption>Listing expenses</figcaption>
            <dl>
              <div><dt>Photography</dt><dd>$225</dd></div>
              <div><dt>Yard sign</dt><dd>$60</dd></div>
              <div><dt>Total spent</dt><dd>$285</dd></div>
            </dl>
          </figure>
        </div>
        <div className={styles.caption}>
          <p>Expenses &amp; mileage</p>
          <h2 data-funnel-section="expense_story">What did that listing cost?</h2>
          <p>Tag receipts to the deal and log showing miles while the trip is fresh.</p>
          <Link href="/agent-expense-worksheet">Try the expense worksheet →</Link>
        </div>
      </article>
      <article className={styles.post} data-reveal>
        <Image src="/stories/closing-keys.webp" width={960} height={659} sizes="(max-width: 680px) 94vw, 500px" alt="House keys being handed over at closing" />
        <div className={styles.caption}>
          <p>Cash planning</p>
          <h2 data-funnel-section="cash_story">Will this check last until the next one?</h2>
          <p>With $2,400 on hand and $950 in upcoming bills, you have <strong>$1,450</strong> to work with before your next closing.</p>
        </div>
      </article>
      <details className={styles.fit}>
        <summary>Is this built for my business?</summary>
        <ul>{agentChecklist.map(item => <li key={item}>{item}</li>)}</ul>
        <p>Your split. Your cap. eXp, KW, Real, RE/MAX, independent.</p>
      </details>
    </section>
  );
}
