import Image from "next/image";
import Link from "next/link";
import { plans } from "../lib/offer";
export const metadata = {
  title: "Real estate commission and expense tracker | Agent Money Tracker",
  alternates: { canonical: "/" },
};
export default function Home() {
  return (
    <main className="editorial">
      <section className="hero wrapper">
        <div className="hero-copy">
          <p className="eyebrow">Commission & expense planning for agents</p>
          <h1>Know what you’ll keep from your next closing.</h1>
          <p className="lead">
            See where your commission goes after your brokerage split, fees, and
            tax reserve. Plan for the bills between closings.
          </p>
          <div className="actions">
            <Link href="/commission-calculator" className="action">
              Calculate my take-home ↗
            </Link>
            <Link href="/signup" className="text-action">
              Start free trial →
            </Link>
          </div>
          <p className="fine">
            30 days free · $4.97/month or $49.99/year after trial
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
      <section className="band">
        <div className="wrapper">
          <h2>From closing day to the next check.</h2>
          <div className="features">
            {[
              [
                "Commission splits",
                "See how much goes to your brokerage, how close you are to your cap, and what comes home.",
                "Try the calculator",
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
                {id === "yearly" ? "Save $9.65 each year." : "Billed monthly."}
              </p>
              <Link className="action" href={"/signup?plan=" + id}>
                Start 30-day trial →
              </Link>
            </article>
          ))}
          <p className="fine">
            Payment method required. Your plan renews automatically after the
            trial. Cancel in Settings before renewal to avoid a charge.
          </p>
        </div>
      </section>
      <footer className="wrapper foot">
        <span>Agent Money Tracker</span>
        <a href="mailto:support@agentmoneytracker.com">Contact support ↗</a>
      </footer>
    </main>
  );
}
