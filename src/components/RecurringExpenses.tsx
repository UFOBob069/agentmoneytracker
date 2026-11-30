"use client";
import { useEffect, useState } from "react";
import {
  doc,
  collection,
  onSnapshot,
  runTransaction,
  deleteField,
  updateDoc,
  Timestamp,
} from "firebase/firestore";
import { db } from "../firebase";
import { localDay } from "../lib/ledger";
export function nextMonth(date: string, anchor: number) {
  const [year, month] = date.split("-").map(Number);
  const last = new Date(year, month + 1, 0);
  return localDay(
    new Date(
      last.getFullYear(),
      last.getMonth(),
      Math.min(anchor, last.getDate()),
    ),
  );
}
type Recurring = {
  due: string;
  anchor: number;
  category: string;
  amount: number;
  notes: string;
  deal: string;
  dealId?: string;
};
export default function RecurringExpenses({ uid }: { uid: string }) {
  const [rows, setRows] = useState<Record<string, Recurring>>({}),
    [issue, setIssue] = useState(""),
    [busy, setBusy] = useState("");
  useEffect(
    () =>
      onSnapshot(
        doc(db, "userProfiles", uid),
        (snap) => setRows(snap.data()?.recurringExpenses ?? {}),
        () => setIssue("Could not load recurring expenses."),
      ),
    [uid],
  );
  async function record(id: string, due: string) {
    setIssue("");
    setBusy(id);
    try {
      const profile = doc(db, "userProfiles", uid),
        entry = doc(collection(db, "expenses"));
      await runTransaction(db, async (tx) => {
        const row: Recurring | undefined = (await tx.get(profile)).data()
          ?.recurringExpenses?.[id];
        if (!row || row.due !== due)
          throw Error("This occurrence has already been recorded or changed.");
        tx.set(entry, {
          userId: uid,
          date: due,
          amount: row.amount,
          category: row.category,
          notes: row.notes,
          deal: row.deal,
          dealId: row.dealId || "",
          recurringId: id,
          createdAt: Timestamp.now(),
        });
        tx.update(profile, {
          ["recurringExpenses." + id + ".due"]: nextMonth(due, row.anchor),
        });
      });
    } catch (e) {
      setIssue(e instanceof Error ? e.message : "Could not record expense.");
    } finally {
      setBusy("");
    }
  }
  if (!Object.keys(rows).length && !issue) return null;
  return (
    <section className="workspace-panel p-6 mb-6">
      <h2>Recurring expenses</h2>
      <ul>
        {Object.entries(rows)
          .sort((a, b) => a[1].due.localeCompare(b[1].due))
          .map(([id, r]) => (
            <li key={id} className="ledger-line">
              <span>
                {r.category} · ${r.amount.toFixed(2)} · next {r.due}
              </span>
              <button
                className="secondary"
                disabled={!!busy || r.due > localDay()}
                onClick={() => record(id, r.due)}
              >
                Record due expense
              </button>
              <button
                type="button"
                className="text-action"
                onClick={async () => {
                  try {
                    await updateDoc(doc(db, "userProfiles", uid), {
                      ["recurringExpenses." + id]: deleteField(),
                    });
                  } catch {
                    setIssue("Could not stop this schedule.");
                  }
                }}
              >
                Stop repeating
              </button>
            </li>
          ))}
      </ul>
      {issue && <p role="alert">{issue}</p>}
    </section>
  );
}
