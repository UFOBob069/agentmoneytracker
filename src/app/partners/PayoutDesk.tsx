"use client";
import { useState } from "react";
import type { User } from "firebase/auth";
type Row = {
  code: string;
  email: string;
  claimed: boolean;
  available: number;
  pending: number;
  paid: number;
};
const dollars = (n: number) => "$" + (n / 100).toFixed(2);
export default function PayoutDesk({ user }: { user: User }) {
  const [rows, setRows] = useState<Row[]>([]),
    [after, setAfter] = useState(""),
    [selected, setSelected] = useState<Row | null>(null);
  const [reference, setReference] = useState(""),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  async function api(body: Record<string, unknown>) {
    const res = await fetch("/api/partners", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + (await user.getIdToken()),
      },
      body: JSON.stringify(body),
    });
    const result = await res.json();
    if (!res.ok) throw Error(result.error);
    return result;
  }
  async function report(cursor = "") {
    const result = await api({ action: "list", after: cursor });
    setRows((old) => (cursor ? [...old, ...result.rows] : result.rows));
    setAfter(result.after || "");
    setSelected(null);
    if (!result.rows.length && !cursor) setMessage("No partners yet.");
  }
  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try {
      await fn();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <details>
      <summary>Monthly payout report</summary>
      <p>
        Review eligible balances, arrange payment with the verified partner,
        then record the completed transfer here.
      </p>
      <button
        className="secondary"
        disabled={busy}
        onClick={() => run(() => report())}
      >
        Load balances
      </button>
      {rows.map((row) => (
        <p key={row.code}>
          <strong>{row.email}</strong> ·{" "}
          {row.claimed ? "Claimed" : "Awaiting claim"} · {dollars(row.pending)}{" "}
          pending · {dollars(row.available)} available · {dollars(row.paid)}{" "}
          paid{" "}
          {row.claimed && row.available > 0 && (
            <button
              className="text-action"
              disabled={busy}
              onClick={() => {
                setSelected(row);
                setReference("");
              }}
            >
              Record a completed payout
            </button>
          )}
        </p>
      ))}
      {after && (
        <button
          className="secondary"
          disabled={busy}
          onClick={() => run(() => report(after))}
        >
          Load more partners
        </button>
      )}
      {selected && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              await api({
                action: "settle",
                code: selected.code,
                cents: selected.available,
                reference,
              });
              await report();
              setMessage("Completed payout recorded.");
            });
          }}
        >
          <label>
            Transfer reference for {dollars(selected.available)} sent to{" "}
            {selected.email}
            <input
              minLength={4}
              maxLength={120}
              required
              value={reference}
              onChange={(e) => setReference(e.target.value)}
            />
          </label>
          <button disabled={busy} className="secondary">
            Record payment already sent
          </button>
        </form>
      )}
      {message && <p role="status">{message}</p>}
    </details>
  );
}
