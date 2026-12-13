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
  const [usingCalculator, setUsingCalculator] = useState(false);
  const [pastTrigger, setPastTrigger] = useState(false);
  const link = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const calculator = document.querySelector("[data-closing-result]");
    if (!calculator || !("IntersectionObserver" in window)) return;
    // Keep the floating link from obscuring the action that saves the entered numbers.
    const observer = new IntersectionObserver(([entry]) => setUsingCalculator(entry.isIntersecting));
    observer.observe(calculator);
    return () => observer.disconnect();
  }, [page]);

  useEffect(() => {
    if (page !== "/") return;
    const trigger = document.getElementById("home-sticky-trigger");
    if (!trigger || typeof IntersectionObserver === "undefined") {
      setPastTrigger(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      setPastTrigger(entry.boundingClientRect.bottom <= 0);
    });
    observer.observe(trigger);
    return () => observer.disconnect();
  }, [page]);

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

  const label = workspace ? "Open dashboard" : resumeBilling ? "Manage billing" : user ? "Open dashboard" : "Start free";
  if (usingCalculator || (page === "/" && !pastTrigger)) return null;

  return (
    <Link
      ref={link}
      href={workspace ? "/dashboard" : resumeBilling ? "/settings#billing" : user ? "/dashboard" : "/signup?free=1"}
      className="floating-trial"
      data-signup={!workspace && !resumeBilling ? true : undefined}
      onClick={() => {
        if (!user)
          track("free_cta_click", {
            page_path: page,
            placement: "sticky",
            cta_text: label,
          });
      }}
    >
      <span>
        {!user && (
          <span className="floating-offer">{messages[index]}</span>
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
