"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { track } from "../lib/offer";
const marketingPages = ["/", "/my-commission", "/for-agents", "/signup", "/commission-calculator", "/agent-expense-worksheet", "/pricing"];

export default function Funnel() {
  const path = usePathname();
  useEffect(() => {
    if (!marketingPages.includes(path) && !path.startsWith("/calculators/")) return;
    try {
      if (!localStorage.getItem("amt.visitor")) {
        localStorage.setItem("amt.visitor", crypto.randomUUID());
      }
    } catch { /* Anonymous events also work without visitor storage. */ }
    track("funnel_visit", { page_path: path });
    if (path === "/signup") return;

    function onClick(event: MouseEvent) {
      const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>("a[data-trial-placement], a[data-free-placement]");
      if (link) track(link.dataset.freePlacement ? "free_cta_click" : "trial_cta_click", { page_path: path, placement: link.dataset.freePlacement ?? link.dataset.trialPlacement });
    }
    document.addEventListener("click", onClick, true);
    const observer = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting || entry.intersectionRatio < 0.5) continue;
        track("landing_section_view", { page_path: path, section_name: (entry.target as HTMLElement).dataset.funnelSection });
        observer?.unobserve(entry.target);
      }
    }, { threshold: 0.5 });
    document.querySelectorAll("[data-funnel-section]").forEach(el => observer?.observe(el));
    return () => {
      observer?.disconnect();
      document.removeEventListener("click", onClick, true);
    };
  }, [path]);
  return null;
}
