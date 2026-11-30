"use client";
import { useState } from "react";
import { doc, collection, runTransaction, Timestamp } from "firebase/firestore";
import { db } from "../firebase";
import { parseExpenseCsv } from "../lib/expenseImport";
import { saveCsv } from "../lib/ledger";
export default function ExpenseImport({ uid }: { uid: string }) {
  const [preview, setPreview] = useState<ReturnType<
      typeof parseExpenseCsv
    > | null>(null),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const expenseLabel = preview?.records.length === 1 ? "expense" : "expenses";
  async function read(file?: File) {
    setPreview(null);
    setMessage("");
    if (!file) return;
    setBusy(true);
    try {
      if (file.size > 512000) throw Error("Choose a CSV under 500 KB.");
      setPreview(parseExpenseCsv(await file.text()));
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Could not read CSV.");
    } finally {
      setBusy(false);
    }
  }
  async function commit() {
    if (!preview) return;
    setBusy(true);
    setMessage("");
    try {
      const bytes = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(JSON.stringify(preview.records)),
      );
      const hash = Array.from(new Uint8Array(bytes), (b) =>
        b.toString(16).padStart(2, "0"),
      ).join("");
      const profile = doc(db, "userProfiles", uid);
      await runTransaction(db, async (tx) => {
        if ((await tx.get(profile)).data()?.expenseImports?.[hash])
          throw Error("These rows have already been imported.");
        for (const row of preview.records)
          tx.set(doc(collection(db, "expenses")), {
            ...row,
            userId: uid,
            createdAt: Timestamp.now(),
          });
        tx.set(
          profile,
          { userId: uid, expenseImports: { [hash]: true } },
          { merge: true },
        );
      });
      setMessage(
        "Imported " + preview.records.length + " " + expenseLabel + ".",
      );
      setPreview(null);
    } catch (e) {
      setMessage(
        e instanceof Error ? e.message : "Import failed. Please retry.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="workspace-panel p-6 mb-6">
      <summary>Import expenses from CSV</summary>
      <p>
        Choose up to 250 cash expenses. Include only entries you haven’t
        recorded. Mileage rows are skipped.
      </p>
      <button
        className="text-action"
        onClick={() =>
          saveCsv(
            [
              {
                date: "2026-01-15",
                category: "MLS dues",
                amount: 75,
                notes: "Example row",
              },
            ],
            [
              ["date", "Date"],
              ["category", "Category"],
              ["amount", "Amount"],
              ["notes", "Notes"],
            ],
            "expense-template.csv",
          )
        }
      >
        Download example CSV
      </button>
      <label className="block">
        Expense CSV
        <input
          type="file"
          accept=".csv,text/csv"
          disabled={busy}
          onChange={(e) => void read(e.target.files?.[0])}
        />
      </label>
      {preview && (
        <div>
          <p>
            {preview.records.length} {expenseLabel} · $
            {preview.records.reduce((n, r) => n + r.amount, 0).toFixed(2)} ·{" "}
            {preview.mileage} mileage {preview.mileage === 1 ? "row" : "rows"}{" "}
            skipped
          </p>
          <ul>
            {preview.records.slice(0, 3).map((r, i) => (
              <li key={i}>
                {r.date} · {r.category} · ${r.amount.toFixed(2)}
              </li>
            ))}
          </ul>
          <button className="action small" disabled={busy} onClick={commit}>
            Import {preview.records.length} {expenseLabel}
          </button>
        </div>
      )}
      {message && <p role="status">{message}</p>}
    </details>
  );
}
