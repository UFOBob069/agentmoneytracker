"use client";

import { useEffect, useRef, type ReactNode } from "react";

export default function ScrollSections({
  children,
  className,
}: {
  children: ReactNode;
  className: string;
}) {
  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = main.current;
    if (!root || !("IntersectionObserver" in window)) return;
    const desktop = window.matchMedia("(min-width: 801px)").matches;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("arrived");
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: desktop ? "0px 0px -64px 0px" : "0px 0px -8% 0px" },
    );
    root
      .querySelectorAll("[data-reveal]")
      .forEach((element) => {
        if (element.getBoundingClientRect().top >= window.innerHeight) {
          element.classList.add("reveal-waiting");
        }
        observer.observe(element);
      });
    return () => observer.disconnect();
  }, []);

  return (
    <main ref={main} className={className} data-scroll-sections>
      {children}
    </main>
  );
}
