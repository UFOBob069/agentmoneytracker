"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { plans, track } from "../../lib/offer";
import styles from "./landing.module.css";

export default function TrialOffer({
  placement,
}: {
  placement: "hero" | "closing" | "split_example" | "testimonials";
}) {
  const compact = placement === "split_example" || placement === "testimonials";
  return (
    <div className={styles.offer}>
      <Link
        className={styles.cta}
        href="/signup"
        onClick={() =>
          track("trial_cta_click", { page_path: "/for-agents", placement })
        }
      >
        Start my free trial <ArrowRight size={19} aria-hidden="true" />
      </Link>
      {!compact && <p>
        <strong>$0 today for 30 days.</strong> Card required. Then{" "}
        {plans.monthly.price}/month or {plans.yearly.price}/year. Cancel
        anytime.
      </p>}
    </div>
  );
}
