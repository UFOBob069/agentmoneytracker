"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { useSubscription } from "../hooks/useSubscription";

const sections = [
  { id: "overview", label: "Overview" },
  { id: "demo", label: "Demo" },
  { id: "calculator", label: "Calculator" },
  { id: "features", label: "Features" },
  { id: "reviews", label: "Reviews" },
  { id: "pricing", label: "Pricing" },
  { id: "faq", label: "FAQ" },
];

export default function HomeNavigation({ menuOpen }: { menuOpen: boolean }) {
  const mobileMenu = useRef<HTMLDetailsElement>(null);
  const nav = useRef<HTMLElement>(null);
  const [active, setActive] = useState("overview");
  const { user, active: subscribed, loading, error } = useSubscription();

  useEffect(() => {
    const targets = sections
      .map(({ id }) => document.getElementById(id))
      .filter((section): section is HTMLElement => section !== null);
    let frame = 0;
    function measure() {
      frame = 0;
      const threshold = (nav.current?.getBoundingClientRect().bottom ?? 0) + 18;
      let current = "overview";
      for (const section of targets) {
        if (section.getBoundingClientRect().top > threshold) break;
        current = section.id;
      }
      if (
        window.scrollY > 0 &&
        Math.ceil(window.scrollY + window.innerHeight) >=
          document.documentElement.scrollHeight - 2
      )
        current = "faq";
      setActive(current);
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(measure);
    }
    measure();
    const resize = new ResizeObserver(schedule);
    targets.forEach((section) => resize.observe(section));
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);
  const useWorkspace = Boolean(user && (subscribed || loading || error));
  return (
    <>
      <nav ref={nav} className="home-sections" aria-label="On this page">
        <div className="wrapper section-nav-inner">
          <span className="section-nav-label" aria-hidden="true">
            On this page
          </span>
          <div className="section-links">
            {sections.map(({ id, label }) => (
              <a
                key={id}
                href={"#" + id}
                aria-current={active === id ? "location" : undefined}
              >
                {label}
              </a>
            ))}
          </div>
          <details
            ref={mobileMenu}
            className="section-picker"
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget))
                event.currentTarget.open = false;
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.currentTarget.open = false;
                event.currentTarget.querySelector("summary")?.focus();
              }
            }}
          >
            <summary
              aria-label={
                "Jump to section. Current section: " +
                sections.find((s) => s.id === active)?.label
              }
            >
              {sections.find((s) => s.id === active)?.label}
            </summary>
            <div className="mobile-section-links">
              {sections.map(({ id, label }) => (
                <a
                  key={id}
                  href={"#" + id}
                  aria-current={active === id ? "location" : undefined}
                  onClick={() => {
                    if (mobileMenu.current) mobileMenu.current.open = false;
                  }}
                >
                  {label}
                </a>
              ))}
            </div>
          </details>
        </div>
      </nav>
      {!menuOpen && (
        <Link
          className="floating-trial"
          href={useWorkspace ? "/dashboard" : "/signup"}
        >
          {useWorkspace ? "Open dashboard" : "Start my free trial"}{" "}
          <ArrowRight size={17} aria-hidden="true" />
        </Link>
      )}
    </>
  );
}
