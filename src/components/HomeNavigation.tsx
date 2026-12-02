"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

const sections = [
  { id: "overview", label: "Overview" },
  { id: "demo", label: "Demo" },
  { id: "calculator", label: "Calculator" },
  { id: "features", label: "Features" },
  { id: "reviews", label: "Reviews" },
  { id: "pricing", label: "Pricing" },
  { id: "faq", label: "FAQ" },
];

export default function HomeNavigation() {
  const mobileMenu = useRef<HTMLDetailsElement>(null);
  const nav = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState("overview");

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
  return (
    <div ref={nav} className="home-sections">
      <div className="wrapper section-nav-inner">
        <nav className="section-jumps" aria-label="On this page">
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
        </nav>
        <Link href="/partners" className="header-partner">
          <span className="partner-full">Earn 15% with Closing Circle</span>
          <span className="partner-short">Earn 15% as a partner</span>
          <span aria-hidden="true">→</span>
        </Link>
      </div>
    </div>
  );
}
