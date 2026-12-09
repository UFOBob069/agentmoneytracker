import FeatureShowcase, { AgentFitAndCap } from "../components/FeatureShowcase";
import DashboardDemo from "../components/DashboardDemo";
import HomepageSections from "../components/HomepageSections";
import ClosingCalculator from "../components/ClosingCalculator";
import Image from "next/image";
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
    <HomepageSections>
      <section id="overview" className="hero wrapper">
        <div className="hero-copy">
          <p className="hero-audience">
            For 1099 real estate agents on a split and cap.
          </p>
          <h1>Your commission check isn&apos;t your take-home.</h1>
          <p className="lead">
            See what&apos;s left after your split, cap, fees, and what to set aside for taxes. For 1099 real estate agents.
          </p>
          <div className="hero-offer">
            <div className="hero-buttons">
              <Link href="#calculator" className="action hero-calculate">Calculate my take-home</Link>
              <Link data-trial-placement="hero" href="/signup" className="action hero-trial">Start my free trial</Link>
            </div>
            <p><strong>$0 today · 30 days free · Cancel anytime</strong>
              <span>Card required. Then $4.97/month or $49.99/year.</span>
            </p>
          </div>
        </div>
        <aside className="statement" aria-label="Example closing statement">
          <div className="statement-head">
            <span className="eyebrow">Example closing statement</span>
            <span aria-hidden="true">⌂</span>
          </div>
          <div className="property-heading">
            <div>
              <h2>$416,700 closing</h2>
              <p>2.7% illustrative commission · 80/20 split</p>
            </div>
            <Image
              src="/park-avenue.webp"
              alt=""
              width={150}
              height={100}
              priority
              className="property-portrait"
            />
          </div>
          <dl>
            {[
              ["Gross commission", currency.format(closing.gross)],
              ["Brokerage share · 20%", "−" + currency.format(closing.brokerage)],
              ["Transaction fee", "−$200.00"],
              ["Set aside for taxes · 25%", "−" + currency.format(closing.taxes)],
            ].map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <p className="closing-cap-progress">Cap progress: $2,250 of $16,000.</p>
          <div className="statement-total">
            <span>Estimated take-home</span>
            <strong>{currency.format(closing.takeHome)}</strong>
          </div>
          <p className="closing-source">Sale price based on the October 2026 U.S. median for existing homes. <a href="https://www.nar.realtor/newsroom/existing-home-sales-decreased-5-5-percent-october-nar-report">Source: NAR</a></p>
        </aside>
      </section>
      <AgentFitAndCap />
      <section id="demo" className="wrapper showcase" data-reveal>
        <DashboardDemo />
      </section>
      <section id="calculator" className="band">
        <div className="wrapper calculator-layout">
          <div data-reveal>
            <p className="eyebrow">Free commission calculator</p>
            <h2>Run your next closing.</h2>
            <p>
              Use the rate you negotiated and your brokerage’s share. Adjust the
              numbers as often as you like. Create an account when you’re ready
              to save.
            </p>
            <aside className="quarterly-dates">
              <h3>What should I set aside for taxes?</h3>
              <p>No one withholds taxes from commission checks in a typical 1099 arrangement. Try a percentage in the calculator to see what you can spend and what to keep for your next payment.</p>
              <p>Federal estimated tax payments are generally due <strong>Apr 15, Jun 15, Sep 15, and Jan 15</strong>. The January payment is for the previous tax year. Weekend and holiday deadlines move to the next business day. <a href="https://www.irs.gov/faqs/estimated-tax/individuals">IRS payment dates</a></p>
            </aside>
          </div>
          <ClosingCalculator />
        </div>
      </section>
      <FeatureShowcase />
      <section
        id="reviews"
        aria-labelledby="agent-quotes"
        className="wrapper agent-quotes"
      >
        <p className="eyebrow">Agent testimonials</p>
        <h2 data-funnel-section="testimonials" id="agent-quotes" data-reveal>In agents’ own words.</h2>
        <p className="customer-deal-count">{customerDealCount}</p>
        <div className="quote-grid">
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
            <h2 data-funnel-section="pricing" id="plan-heading">Choose your billing cycle.</h2>
            <p>
              Both plans include deals, expenses, receipts, mileage, planning,
              and CSV exports.
            </p>
          </div>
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
          <summary>When will I be charged?</summary>
          <p>
            Stripe asks for a card at checkout. You pay $0 today. After 30 days,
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
    </HomepageSections>
  );
}
