import FeatureShowcase from "../components/FeatureShowcase";
import DashboardDemo from "../components/DashboardDemo";
import ScrollSections from "../components/ScrollSections";
import ClosingCalculator from "../components/ClosingCalculator";
import Image from "next/image";
import styles from "./home-feed.module.css";
import Link from "next/link";
import { customerDealCount, testimonials } from "../lib/testimonials";
import { plans } from "../lib/offer";
import { percentageClosing } from "../lib/commission";
export const metadata = {
  title: "Real estate commission and expense tracker | Agent Money Tracker",
  alternates: { canonical: "/" },
};


const monthlyCents = Math.round(Number(plans.monthly.price.slice(1)) * 100);
const annualCents = Math.round(Number(plans.yearly.price.slice(1)) * 100);
const asDollars = (cents: number) => "$" + (cents / 100).toFixed(2);
const closing = percentageClosing({ price: 416700, percent: 2.7, split: 20, cap: 16000, fees: 200, reserve: 25 });
const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const monthlyTotal = asDollars(monthlyCents * 12);
const savings = asDollars(monthlyCents * 12 - annualCents);
const equivalent = asDollars(annualCents / 12);

export default function Home() {
  return (
    <ScrollSections className="editorial">
      <section id="overview" className={`hero wrapper ${styles.hero}`}>
        <span id="home-sticky-trigger" className={styles.stickyTrigger} aria-hidden="true" />
        <div className="hero-copy">
          <p className="hero-audience">
            For 1099 real estate agents on a split and cap.
          </p>
          <h1>Your commission check isn&apos;t your take-home.</h1>
          <p className="lead">
            See what stays with you after your brokerage split, fees, and what you set aside for taxes.
          </p>
          <div className={styles.heroActions}>
            <Link data-free-placement="hero" href="/signup?free=1" className={styles.signup}>Track my first closing free <span aria-hidden="true">→</span></Link>
            <Link href="#calculator">Try the calculator</Link>
          </div>
          <p className={styles.trialTerms}>One closing free · Unlimited estimates · No card required.</p>
        </div>
        <figure className={styles.cover}>
          <Image src="/stories/sold-sign.webp" width={960} height={676} priority sizes="(max-width: 760px) 94vw, 480px" alt="Red SOLD sign in front of a home" />
          <figcaption>
            <p>Example · $416,700 closing</p>
            <div><span>Estimated take-home</span><strong>{currency.format(closing.takeHome)}</strong></div>
            <details>
              <summary>See the breakdown</summary>
              <dl>
                {[
                  ["Gross commission at 2.7%", closing.gross],
                  ["Brokerage share at 20%", -closing.brokerage],
                  ["Transaction fee", -200],
                  ["Set aside for taxes at 25%", -closing.taxes],
                ].map(([k,v]) => <div key={k}><dt>{k}</dt><dd>{currency.format(Number(v))}</dd></div>)}
              </dl>
              <p>Cap progress: $2,250 of $16,000.</p>
            </details>
          </figcaption>
        </figure>
      </section>
      <FeatureShowcase />
      <section id="demo" className="wrapper showcase" data-reveal>
        <DashboardDemo />
      </section>
      <section id="calculator" className="band">
        <div className="wrapper calculator-layout">
          <div data-reveal>
            <p className="eyebrow">Free commission calculator</p>
            <h2>Run your next closing.</h2>
            <p>Enter your deal terms to see what you could take home.</p>
          </div>
          <ClosingCalculator />
        </div>
      </section>
      <section
        id="reviews"
        aria-labelledby="agent-quotes"
        className="wrapper agent-quotes"
      >
        <p className="eyebrow">Agent testimonials</p>
        <h2 data-funnel-section="testimonials" id="agent-quotes" data-reveal>In agents’ own words.</h2>
        <p className="customer-deal-count">{customerDealCount}</p>
        <div className={`quote-grid ${styles.reviews}`} role="region" aria-label="Agent testimonials" tabIndex={0}>
          {testimonials.map(({ name, role, quote }) => (
            <figure key={name} data-reveal>
              <span
                className="review-stars"
                role="img"
                aria-label="5 out of 5 stars"
              >
                ★★★★★
              </span>
              <blockquote>“{quote}”</blockquote>
              <figcaption>
                <strong>{name}</strong>
                <span>{role}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>
      <section
        id="pricing"
        aria-labelledby="plan-heading"
        className="home-pricing"
      >
        <div className="wrapper">
          <div className="pricing-intro" data-reveal>
            <p className="eyebrow">Pricing</p>
            <h2 data-funnel-section="pricing" id="plan-heading">Ready for more than one closing?</h2>
            <p>
              Both paid plans include unlimited deals, expenses, receipts, mileage, planning,
              and CSV exports.
            </p>
          </div>
          <p className="text-center mb-6"><Link className="text-action" href="/pricing">Compare free, individual and team pricing →</Link></p>
          <div className="billing-options">
            {(["yearly", "monthly"] as const).map((id) => {
              const plan = plans[id];
              const annual = id === "yearly";
              return (
                <article
                  className={annual ? "billing-card annual" : "billing-card"}
                  key={id}
                  data-reveal
                >
                  <div className="billing-card-head">
                    <h3>{plan.label}</h3>
                    {annual && (
                      <span className="annual-deal">Nearly 2 months free</span>
                    )}
                  </div>
                  <p className="billing-price">
                    <strong>{plan.price}</strong> / {plan.period}
                  </p>
                  <div className="billing-comparison">
                    {annual ? (
                      <>
                        <strong>Save {savings} per year.</strong>
                        <p>
                          {plan.price} billed once, the equivalent of{" "}
                          {equivalent}/month.
                        </p>
                      </>
                    ) : (
                      <>
                        <strong>{monthlyTotal} over 12 months.</strong>
                        <p>{plan.price} billed each month.</p>
                      </>
                    )}
                  </div>
                  <Link
                    className="action"
                    data-trial-placement={`pricing_${id}`} href={"/signup?plan=" + id}
                    aria-label={
                      "Start my free trial with " +
                      plan.label.toLowerCase() +
                      " billing"
                    }
                  >
                    Start my free trial <span aria-hidden="true">→</span>
                  </Link>
                </article>
              );
            })}
          </div>
          <p className="billing-terms">
            <strong>$0 today · Cancel anytime.</strong> Card required. Your plan
            renews after the 30-day trial. Cancel in Settings before renewal to
            avoid a charge.
          </p>
        </div>
      </section>
      <section id="faq" className="wrapper trust">
        <p className="eyebrow">FAQ</p>
        <h2 data-reveal>Before you sign up</h2>
        <details>
          <summary>Will this work with my brokerage?</summary>
          <p>
            Yes. You enter your deals and brokerage terms manually. There’s no
            automatic brokerage connection. Use your own split, cap and royalty
            terms with eXp, Keller Williams, RE/MAX or any other brokerage.
          </p>
        </details>
        <details>
          <summary>When are quarterly estimated taxes due?</summary>
          <p>No one withholds taxes from commission checks in a typical 1099 arrangement. Federal estimates are generally due Apr 15, Jun 15, Sep 15, and Jan 15. Weekends and holidays can move the deadline. <a href="https://www.irs.gov/faqs/estimated-tax/individuals">IRS payment dates</a></p>
        </details>
        <details>
          <summary>When will I be charged?</summary>
          <p>
            Your first closing is free. If you upgrade, Stripe asks for a card at checkout. You pay $0 today. After 30 days,
            your selected plan renews at $4.97 monthly or $49.99 annually. Open
            Settings → Billing to cancel before renewal.
          </p>
        </details>
        <details>
          <summary>Is the amount I set aside for taxes what I’ll owe?</summary>
          <p>
            The reserve sets aside a percentage you choose. Your actual tax
            depends on your household income, deductions, withholding and other
            payments. Review it with your tax preparer.
          </p>
        </details>
        <details>
          <summary>How is my financial data handled?</summary>
          <p>
            Firebase handles account sign-in and stores your records and
            receipts. Connections use HTTPS. Stripe collects your card details
            on its hosted checkout.{" "}
            <Link href="/privacy">Read the privacy notice.</Link>
          </p>
        </details>
      </section>
    </ScrollSections>
  );
}
