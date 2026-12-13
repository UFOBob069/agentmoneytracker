"use client";

import { useState } from "react";
import { track } from "../../lib/offer";
import styles from "./pricing.module.css";

const tiers = [
  { seats: 10, price: 29 },
  { seats: 25, price: 59 },
  { seats: 50, price: 99 },
];

export default function TeamPilot() {
  const [tier, setTier] = useState(tiers[0]);
  const subject = "Team pilot for up to " + tier.seats + " agents";
  const message = [
    "Hi David,",
    "I’m interested in the $" + tier.price + "/month pilot for up to " + tier.seats + " agents. Could we walk through how it would work?",
    "Team or brokerage name: ",
    "Number of agents: ",
    "Best time for a short call: ",
  ].join("\n\n");
  return (
    <section id="teams" className={styles.teams} data-funnel-section="team_pricing">
      <div>
        <p>Team & brokerage pilot</p>
        <h2>Help your agents plan their first paycheck.</h2>
        <p>Give agents a way to work through a closing during onboarding. You sponsor the full workspace. Each agent keeps their own commission, tax and expense numbers private.</p>
      </div>
      <div>
        <fieldset>
          <legend>How many agents would you cover?</legend>
          {tiers.map(option => (
            <button key={option.seats} type="button" aria-pressed={tier === option} onClick={() => {
              setTier(option);
              track("team_plan_select", { seats: option.seats });
            }}>
              <span>Up to {option.seats} agents</span><strong>${option.price}/mo</strong>
            </button>
          ))}
        </fieldset>
        <a className={styles.button} href={"mailto:support@agentmoneytracker.com?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(message)}
          onClick={() => track("team_inquiry_click", { seats: tier.seats })}>
          Email about the ${tier.price}/mo pilot →
        </a>
        <small>We’ll confirm availability and setup by email before billing. You can also write to support@agentmoneytracker.com.</small>
      </div>
    </section>
  );
}
