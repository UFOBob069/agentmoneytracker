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

export default function Home() {
  return (
    <main className="editorial">
      <section className="hero wrapper">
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
      <section className="wrapper showcase">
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
      <section className="band">
        <div className="wrapper">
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
      <section aria-labelledby="agent-quotes" className="wrapper agent-quotes">
        <p className="eyebrow">Agent testimonials</p>
        <h2 id="agent-quotes">In agents’ own words.</h2>
        <div className="quote-grid">
          {testimonials.map(({ name, role, quote }) => (
            <figure key={name}>
              <blockquote>“{quote}”</blockquote>
              <figcaption>
                <strong>{name}</strong>
                <span>{role}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>
      <section id="pricing" className="wrapper pricing">
        <div>
          <p className="eyebrow">Pricing</p>
          <h2>
            One workspace.
            <br />
            Choose your billing cycle.
          </h2>
          <p>
            Both plans include deals, expenses, receipts, mileage, planning, and
            CSV exports.
          </p>
        </div>
        <div className="plan-grid">
          {Object.entries(plans).map(([id, p]) => (
            <article className="plan" key={id}>
              <h3>{p.label}</h3>
              <strong>
                {p.price}
                <small> / {p.period}</small>
              </strong>
              <p>
                {id === "yearly"
                  ? "Nearly 2 months free compared with monthly billing."
                  : "Billed monthly."}
              </p>
              <Link className="action" href={"/signup?plan=" + id}>
                Start my free trial
              </Link>
              <p className="trial-terms">
                <strong>$0 today · Cancel anytime.</strong> Card required.
              </p>
            </article>
          ))}
          <p className="fine">
            Payment method required. Your plan renews automatically after the
            trial. Cancel in Settings before renewal to avoid a charge.
          </p>
        </div>
      </section>
      <section id="faq" className="wrapper trust">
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
