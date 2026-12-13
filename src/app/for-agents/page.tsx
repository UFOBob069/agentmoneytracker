import ScrollSections from "../../components/ScrollSections";
import Link from "next/link";
import { Check } from "lucide-react";
import ClosingCalculator from "../../components/ClosingCalculator";
import { customerDealCount, testimonials } from "../../lib/testimonials";
import Image from "next/image";
import StoryCover from "../../components/StoryCover";
import feed from "../home-feed.module.css";
import TrialOffer from "./TrialOffer";
import styles from "./landing.module.css";

export const metadata = {
  title: "Know your take-home commission | Agent Money Tracker",
  description:
    "See how much of your next closing you can spend after your brokerage split, fees and what you set aside for taxes. Save your first closing free without a card.",
  alternates: { canonical: "/for-agents" },
};

export default function Agents() {
  return (
    <ScrollSections className={styles.page}>
      <StoryCover
        image="/stories/sold-sign.webp"
        eyebrow="For 1099 real estate agents"
        title="Sold. Now what can you pay yourself?"
      >
        <p>See where your commission goes after your broker’s share, fees and what you set aside for taxes.</p>
        <TrialOffer placement="hero" />
      </StoryCover>

      <section className={feed.feed} aria-label="From the closing table to your next check">
        <div id="closing-example" className={styles.example}>
          <ClosingCalculator placement="agents" />
        </div>
        <article className={feed.post} data-reveal>
          <div className={feed.receiptFrame}>
            <figure className={feed.receipt}>
              <figcaption>Open house expenses</figcaption>
              <dl>
                <div><dt>Flyers</dt><dd>$45</dd></div>
                <div><dt>Staging</dt><dd>$180</dd></div>
                <div><dt>Total spent</dt><dd>$225</dd></div>
              </dl>
            </figure>
          </div>
          <div className={feed.caption}>
            <p>Listing expenses</p>
            <h2>Keep the receipt with the listing.</h2>
            <p>Snap the receipt, tag the deal and log the showing miles while the trip is fresh.</p>
          </div>
        </article>
        <article className={feed.post} data-reveal>
          <Image src="/stories/closing-keys.webp" width={960} height={659} sizes="(max-width: 680px) 94vw, 480px" alt="House keys changing hands at closing" />
          <div className={feed.caption}>
            <p>Between closings</p>
            <h2>Will this check cover next month?</h2>
            <p>Put upcoming bills next to your expected closing dates. See what you can spend while you wait for the next check.</p>
          </div>
        </article>
      </section>

      <section className={styles.proof} aria-labelledby="proof-heading">
        <div className={styles.sectionInner}>
          <p className={styles.kicker}>Agent testimonials</p>
          <h2 data-funnel-section="testimonials" id="proof-heading">In agents’ own words.</h2>
          <p className="customer-deal-count">{customerDealCount}</p>
          <div className={`${styles.quotes} ${feed.reviews}`} role="region" aria-label="Agent testimonials" tabIndex={0}>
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
          <TrialOffer placement="testimonials" />
        </div>
      </section>

      <section className={styles.close} aria-labelledby="offer-heading">
        <div>
          <p className={styles.kicker}>Your free workspace</p>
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
              "Save one closing for free",
              "Upgrade for expenses, mileage and unlimited deals",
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
          <Link href="/partners">Earn 30% with Closing Circle</Link>{" "}
          on every subscription payment they make.
        </p>
      </aside>
    </ScrollSections>
  );
}
