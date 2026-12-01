import Link from "next/link";
import { Banknote, CalendarDays, ReceiptText, Route } from "lucide-react";
import styles from "./FeatureShowcase.module.css";

export default function FeatureShowcase() {
  return (
    <section
      id="features"
      className={styles.section}
      aria-labelledby="feature-title"
    >
      <div className="wrapper">
        <p className="eyebrow">Features</p>
        <h2 id="feature-title" data-reveal>
          From the first showing to the next paycheck.
        </h2>
        <div className={styles.grid}>
          <article data-reveal className={styles.commission}>
            <div>
              <p className={styles.label}>
                <Banknote aria-hidden="true" /> Commission &amp; caps
              </p>
              <h3>See what hitting your cap does to your check.</h3>
              <p>
                Run your next deal against your brokerage split, remaining cap,
                fees, and tax reserve before you decide what to pay yourself.
              </p>
              <Link href="#calculator">
                Run my own numbers <span aria-hidden="true">→</span>
              </Link>
            </div>
            <figure className={styles.cap}>
              <figcaption>Example · $10,000 commission</figcaption>
              <dl>
                <div>
                  <dt>Brokerage share at 20%</dt>
                  <dd>$2,000</dd>
                </div>
                <div>
                  <dt>Amount left to cap</dt>
                  <dd>$500</dd>
                </div>
              </dl>
              <p>
                <strong>$1,500</strong> more stays with you before fees and
                taxes.
              </p>
            </figure>
          </article>
          <article data-reveal className={styles.expenses}>
            <p className={styles.label}>
              <ReceiptText aria-hidden="true" /> Expenses &amp; receipts
            </p>
            <h3>Know what each listing cost.</h3>
            <p>
              Attach the photography receipt to the deal. Keep MLS dues and
              other overhead alongside it for your accountant.
            </p>
            <figure className={styles.slip}>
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
              Record the trip and its business purpose while you remember them.
              Export your mileage log when it’s time to file.
            </p>
            <figure className={styles.trip}>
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
            <h3>See if your cash lasts until closing.</h3>
            <p>
              Compare the bills due before your next commission with the money
              available today.
            </p>
            <figure className={styles.forecast}>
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
