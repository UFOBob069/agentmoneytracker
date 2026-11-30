import DashboardDemo from "../components/DashboardDemo";
import ClosingCalculator from "../components/ClosingCalculator";
import Image from "next/image";
import Link from "next/link";
import { plans } from "../lib/offer";
export const metadata = {
  title: "Real estate commission and expense tracker | Agent Money Tracker",
  alternates: { canonical: "/" },
};
const testimonials = [
  {
    name: "Sarah M.",
    role: "Top Producer, Keller Williams",
    quote:
      "AgentMoneyTracker makes tracking my deals and expenses effortless. I love how fast and simple it is!",
  },
  {
    name: "James T.",
    role: "Realtor, Compass",
    quote:
      "The mileage tracker and receipt uploads save me hours every month. Highly recommend!",
  },
  {
    name: "Linda C.",
    role: "Broker Associate, eXp Realty",
    quote:
      "Finally, a tool built for agents that just works. My accountant loves the reports!",
  },
];

const monthlyCents = Math.round(Number(plans.monthly.price.slice(1)) * 100);
const annualCents = Math.round(Number(plans.yearly.price.slice(1)) * 100);
const asDollars = (cents: number) => "$" + (cents / 100).toFixed(2);
const monthlyTotal = asDollars(monthlyCents * 12);
const savings = asDollars(monthlyCents * 12 - annualCents);
const equivalent = asDollars(annualCents / 12);

export default function Home() {
  return (
    <main className="editorial">
      <section id="overview" className="hero wrapper">
        <div className="hero-copy">
          <p className="eyebrow">
            Commission &amp; expense tracking for real estate agents.
          </p>
          <h1>Know what you’ll keep from your next real estate closing.</h1>
          <p className="lead">
            Start with gross commission income (GCI). See what your brokerage
            split, cap and fees leave for taxes, MLS dues and the bills between
            closings.
          </p>
          <div className="actions">
            <Link href="#calculator" className="action">
              Calculate my take-home
            </Link>
            <Link href="/signup" className="text-action">
              Start my free trial
            </Link>
          </div>
          <p className="trial-terms">
            <strong>$0 today · Cancel anytime.</strong> Card required for the
            30-day trial. Then $4.97/month or $49.99/year.
          </p>
        </div>
        <aside className="statement" aria-label="Example closing statement">
          <div className="statement-head">
            <span className="eyebrow">Example closing statement</span>
            <span aria-hidden="true">⌂</span>
          </div>
          <div className="property-heading">
            <div>
              <h2>Park Avenue closing</h2>
              <p>$400,000 sale · 3% illustrative commission</p>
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
              ["Gross commission", "$12,000"],
              ["Brokerage split · 20%", "−$2,400"],
              ["Transaction fee", "−$300"],
              ["Tax reserve · 25%", "−$2,325"],
            ].map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <div className="statement-total">
            <span>Estimated take-home</span>
            <strong>$6,975</strong>
          </div>
        </aside>
      </section>
      <section id="demo" className="wrapper showcase">
        <DashboardDemo />
      </section>
      <section id="calculator" className="band">
        <div className="wrapper calculator-layout">
          <div>
            <p className="eyebrow">Free commission calculator</p>
            <h2>Run your next closing.</h2>
            <p>
              Use the rate you negotiated and your brokerage’s share. Adjust the
              numbers as often as you like. Create an account when you’re ready
              to save.
            </p>
          </div>
          <ClosingCalculator />
        </div>
      </section>
      <section id="features" className="band feature-band">
        <div className="wrapper">
          <p className="eyebrow">Features</p>
          <h2>From closing day to the next check.</h2>
          <div className="features">
            {[
              [
                "Commission splits",
                "See how much goes to your brokerage, how close you are to your cap, and what comes home.",
                "Calculate my take-home",
                "/commission-calculator",
              ],
              [
                "Expenses & mileage",
                "Keep receipts, trips, and cash expenses organized for your accountant.",
                "Get the worksheet",
                "/agent-expense-worksheet",
              ],
              [
                "Between closings",
                "Compare upcoming bills with the cash and commissions you expect to have available.",
                "Explore the workflow",
                "/for-agents",
              ],
            ].map(([h, p, t, u]) => (
              <article key={h}>
                <h3>{h}</h3>
                <p>{p}</p>
                <Link className="text-action" href={u}>
                  {t} →
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section
        id="reviews"
        aria-labelledby="agent-quotes"
        className="wrapper agent-quotes"
      >
        <p className="eyebrow">Agent testimonials</p>
        <h2 id="agent-quotes">In agents’ own words.</h2>
        <div className="quote-grid">
          {testimonials.map(({ name, role, quote }) => (
            <figure key={name}>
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
          <div className="pricing-intro">
            <p className="eyebrow">Pricing</p>
            <h2 id="plan-heading">Choose your billing cycle.</h2>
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
                    href={"/signup?plan=" + id}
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
        <h2>Before you sign up</h2>
        <details open>
          <summary>Will this work with my brokerage?</summary>
          <p>
            If you work at eXp Realty, Keller Williams (KW), RE/MAX or an
            independent brokerage, enter the terms in your own agreement. A
            split is the brokerage’s share of a commission. A cap limits how
            much you pay during a period. A royalty is a separate fee that may
            have its own cap. Office and team agreements vary.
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
          <summary>Is the tax reserve my estimated tax payment?</summary>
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
    </main>
  );
}
