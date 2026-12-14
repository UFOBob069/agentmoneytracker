"use client";
import { useState } from "react";
import Link from "next/link";
import { useWorkspaceSubscription } from "./SubscriptionGuard";
import { plans } from "../lib/offer";
export default function Billing() {
  const {
    subscription: s,
    user,
    loading,
    error,
    retry,
  } = useWorkspaceSubscription();
  const [issue, setIssue] = useState(""),
    [busy, setBusy] = useState(false);
  const plan = s?.planType && plans[s.planType];
  const date = s?.status === "trialing" ? s.trialEnd : s?.currentPeriodEnd;
  return (
    <section id="billing" className="tool-panel">
      <h2>Billing & subscription</h2>
      {error ? (
        <div role="alert">
          <p>{error}</p>
          <button type="button" className="secondary" onClick={retry}>
            Check again
          </button>
        </div>
      ) : loading ? (
        <p>Checking your plan…</p>
      ) : (
        <>
          <p>
            {s?.status ?? "Free · One closing included"}
            {plan
              ? " · " + plan.label + " plan · " + plan.price + "/" + plan.period
              : ""}
          </p>
          {date && (
            <p>
              {s?.status === "trialing" ? "Trial ends" : "Billing period ends"}{" "}
              {date.toLocaleDateString()}
            </p>
          )}
          {s?.stripeCustomerId && s.status ? (
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setIssue("");
                try {
                  const r = await fetch("/api/stripe/create-portal-session", {
                    method: "POST",
                    headers: {
                      Authorization: "Bearer " + (await user?.getIdToken()),
                    },
                  });
                  const data = await r.json();
                  if (!r.ok) throw Error(data.error);
                  location.assign(data.url);
                } catch {
                  setIssue("Could not open billing. Please try again.");
                  setBusy(false);
                }
              }}
            >
              Manage billing and cancellation
            </button>
          ) : s?.status === "active" || s?.status === "trialing" ? (
            <a
              className="text-action"
              href="mailto:support@agentmoneytracker.com"
            >
              Contact support to manage this plan
            </a>
          ) : (
            <Link className="action" href="/signup?plan=monthly">
              View plans
            </Link>
          )}
        </>
      )}
      {issue && <p role="alert">{issue}</p>}
    </section>
  );
}
