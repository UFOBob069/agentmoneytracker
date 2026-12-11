import Paycheck from "./Paycheck";
import { testimonials } from "../../lib/testimonials";
import styles from "./page.module.css";

export const metadata = {
  title: "Where does your commission go? | Agent Money Tracker",
  robots: { index: false, follow: true },
};

export default function CommissionLanding() {
  const agent = testimonials[0];
  return (
    <main className={styles.page}>
      <div className={styles.intro}>
        <p className={styles.kicker}>For real estate agents</p>
        <h1 data-funnel-section="commission_hook">You close deals. <span>Where does your money go?</span></h1>
        <p className={styles.lead}>Follow a $10,000 commission through your brokerage split, fees, and tax set-aside. Then try your own closing.</p>
      </div>
      <Paycheck />
      <figure className={styles.quote}>
        <div aria-label="5 out of 5 stars" role="img">★★★★★</div>
        <blockquote>“{agent.quote}”</blockquote>
        <figcaption>{agent.name} · {agent.role}</figcaption>
      </figure>
    </main>
  );
}
