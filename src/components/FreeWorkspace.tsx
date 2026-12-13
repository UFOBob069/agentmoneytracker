"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { User } from "firebase/auth";
import Paycheck, { type SavedClosing } from "../app/my-commission/Paycheck";
import styles from "../app/my-commission/page.module.css";
import { estimateClosing } from "../lib/closingEstimate";
import { entrySaved } from "../lib/entrySaved";
import { localDay } from "../lib/ledger";
import { track } from "../lib/offer";

async function request(user: User, method: string, data?: object) {
  return fetch("/api/closing-estimate", {
    method, cache: "no-store",
    headers: { Authorization: "Bearer " + await user.getIdToken(), "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
}

export default function FreeWorkspace({ user }: { user: User }) {
  const id = useSearchParams().get("estimate");
  return <FreeClosing key={id} user={user} id={id} />;
}

function FreeClosing({ user, id }: { user: User; id: string | null }) {
  const [closing, setClosing] = useState<SavedClosing | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [limit, setLimit] = useState(false);
  useEffect(() => {
    let current = true;
    async function open() {
      if (id) {
        const imported = await request(user, "PUT", { id, day: localDay() });
        if (imported.headers.get("X-Closing-Created")) track("free_closing_saved");
        if (!current) return;
        if (imported.status === 409) setLimit(true);
        else if (imported.status === 404) setNotice("This estimate expired. Run the calculator again to save your numbers.");
        else if (!imported.ok) throw Error();
        else {
          setNotice("Your closing is saved. Add a property name and confirm the date below.");
        }
      }
      const response = await request(user, "GET");
      if (!response.ok) throw Error();
      const row = await response.json();
      if (!current) return;
      setClosing(row);
      if (id && row?.id === id) {
        setLimit(false);
        setNotice("Your closing is saved.");
        history.replaceState(history.state, "", "/deals");
      }
    }
    open().catch(() => {
      if (current) setError("We couldn’t open your closing. Refresh to try again.");
    }).finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [user, id]);

  async function save(row: SavedClosing) {
    setError("");
    setNotice("");
    try {
      const response = await request(user, "PATCH", row);
      if (!response.ok) throw Error();
      setClosing(await response.json());
      setNotice("Changes saved.");
      if (row.closed && !closing?.closed) {
        entrySaved("deal", row.id);
        track("free_closing_recorded");
      }
    } catch {
      setError("Changes couldn’t be saved. Check the date and try again.");
    }
  }

  if (loading) return <main className="tool-panel" role="status">Opening your free dashboard…</main>;
  const amount = closing && estimateClosing(closing.estimate).takeHome;
  const upgrade = "/signup?plan=monthly&next=" + encodeURIComponent(limit && id ? "/deals?estimate=" + id : "/deals");
  return (
    <main className={styles.page}>
      <div className={styles.intro}>
        <p className={styles.kicker}>Free dashboard · {closing ? closing.closed ? "Closed" : "Pending" : "One closing included"}</p>
        <h1>{amount === null ? "What will you keep?" : amount.toLocaleString("en-US", { style: "currency", currency: "USD" })}</h1>
        <p className={styles.lead}>{closing ? "Estimated take-home for " + (closing.address || "your closing") + " on " + new Date(closing.closeDate + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) + "." : "Start with your commission statement. Change any number to see your take-home."}</p>
        {notice && <p className="notice my-4" role="status">{notice}</p>}
        {error && <p className="error my-4" role="alert">{error}</p>}
        {limit && <p className="notice my-4">Your free closing is already in use. Upgrade to save this additional estimate.</p>}
        {(closing || limit) && <div className="mt-6">
          <Link className="text-action" href="/my-commission">Calculate another closing →</Link>
          <p className="mt-5 mb-2">Track unlimited deals, expenses, mileage and your cash between closings for $4.97/month or $49.99/year.</p>
          <Link href={upgrade} className={styles.upgrade} onClick={() => track("trial_cta_click", { placement: "free_dashboard" })}>
            {limit ? "Upgrade to save this deal" : "Try the full workspace"}
          </Link>
        </div>}
      </div>
      {closing ? <Paycheck key={closing.id + closing.closed} closing={closing} onSave={save} /> : !error && !limit && <Paycheck />}
    </main>
  );
}
