"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { track } from "../../lib/offer";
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
        href="/signup?free=1"
        onClick={() =>
          track("free_cta_click", { page_path: "/for-agents", placement })
        }
      >
        Track my first closing free <ArrowRight size={19} aria-hidden="true" />
      </Link>
      {!compact && <p>
        <strong>No card required.</strong> Run as many estimates as you like.
      </p>}
    </div>
  );
}
