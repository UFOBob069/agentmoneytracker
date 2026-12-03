"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useSubscription } from "../hooks/useSubscription";
import { track } from "../lib/offer";

const messages = ["See my take-home", "Track my deals", "Plan my closing"];

export default function StickyTrial({ page }: { page: "/" | "/for-agents" }) {
  const { user, active, subscription, loading, error } = useSubscription();
  const workspace = Boolean(user && (active || loading || error));
  const resumeBilling = !!user && !workspace && !!subscription?.status;
  const [index, setIndex] = useState(0);
  const link = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (user) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer: ReturnType<typeof setInterval> | undefined;
    function schedule() {
      clearInterval(timer);
      if (reduced.matches || document.hidden) return;
      timer = setInterval(() => {
        if (!link.current?.matches(":hover, :focus")) {
          setIndex((current) => (current + 1) % messages.length);
        }
      }, 30_000);
    }
    schedule();
    reduced.addEventListener("change", schedule);
    document.addEventListener("visibilitychange", schedule);
    return () => {
      clearInterval(timer);
      reduced.removeEventListener("change", schedule);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, [user]);

  const label = workspace ? "Open dashboard" : resumeBilling ? "Manage billing" : user ? "Finish signup" : messages[index];

  return (
    <Link
      ref={link}
      href={workspace ? "/dashboard" : resumeBilling ? "/settings#billing" : "/signup"}
      className="floating-trial"
      onClick={() => {
        if (!workspace && !resumeBilling)
          track("trial_cta_click", {
            page_path: page,
            placement: "sticky",
            cta_text: label,
          });
      }}
    >
      <span>
        {!user && (
          <span className="floating-offer">30-day free trial</span>
        )}
        <span key={workspace ? "dashboard" : index} className="floating-label">
          {label}
        </span>
      </span>
      <span className="floating-arrow" aria-hidden="true">
        <ArrowRight size={17} />
      </span>
    </Link>
  );
}
