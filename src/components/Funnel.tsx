"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { auth } from "../firebase";
import { track } from "../lib/offer";
export function entrySaved(type: "expense" | "deal" | "mileage", id: string) {
  track("entry_saved", { entry_type: type });
  const user = auth.currentUser;
  if (user)
    void user
      .getIdToken()
      .then((token) =>
        fetch("/api/first-entry", {
          method: "POST",
          keepalive: true,
          headers: {
            Authorization: "Bearer " + token,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ type, id }),
        }),
      )
      .catch(() => {});
}
export default function Funnel() {
  const path = usePathname();
  useEffect(() => {
    try {
      let visitor = localStorage.getItem("amt.visitor");
      if (!visitor) {
        visitor = crypto.randomUUID();
        localStorage.setItem("amt.visitor", visitor);
      }
      if (
        [
          "/",
          "/signup",
          "/commission-calculator",
          "/for-agents",
          "/agent-expense-worksheet",
        ].includes(path)
      ) {
        // Queue before the Google tag finishes loading.
        const params = { visitor_id: visitor, page_path: path };
        if (typeof window.gtag === "function") track("funnel_visit", params);
        else {
          const send = () => track("funnel_visit", params);
          window.addEventListener("amt-analytics-ready", send, { once: true });
          return () => window.removeEventListener("amt-analytics-ready", send);
        }
      }
    } catch {
      /* Tracking is optional when storage is unavailable. */
    }
  }, [path]);
  return null;
}
