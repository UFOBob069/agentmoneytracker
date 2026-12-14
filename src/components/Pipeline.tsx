"use client";
import NumberField from "./NumberField";
import { useEffect, useState } from "react";
import {
  doc,
  setDoc,
  onSnapshot,
  deleteField,
  updateDoc,
} from "firebase/firestore";
import { db } from "../firebase";
import { localDay } from "../lib/ledger";
import type { ClosingEstimate } from "../lib/closingEstimate";
export type PendingDeal = {
  estimate?: ClosingEstimate;
  address: string;
  closeDate: string;
  totalDealAmount: string;
  commissionPercent: string;
};
const blank = () => ({
  address: "",
  closeDate: localDay(),
  totalDealAmount: "",
  commissionPercent: "",
});
export default function Pipeline({
  uid,
  onClose,
}: {
  uid: string;
  onClose: (id: string, row: PendingDeal) => void;
}) {
  const [rows, setRows] = useState<Record<string, PendingDeal>>({}),
    [draft, setDraft] = useState(blank),
    [issue, setIssue] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(
    () =>
      onSnapshot(
        doc(db, "userProfiles", uid),
        (s) => setRows(s.data()?.pipeline ?? {}),
        () => setIssue("Could not load pending deals."),
      ),
    [uid],
  );
  return (
    <section className="workspace-panel p-6 mb-6">
      <h2>Pending deals</h2>
      <p>Track expected closings here until you record the sale.</p>
      <ul>
        {Object.entries(rows)
          .sort((a, b) => a[1].closeDate.localeCompare(b[1].closeDate))
          .map(([id, row]) => (
            <li className="ledger-line" key={id}>
              <span>
                <strong>{row.address || "Calculator estimate"}</strong> · {row.closeDate} · $
                {Number(row.totalDealAmount).toLocaleString()}
              </span>
              <button
                type="button"
                className="text-action"
                onClick={() => onClose(id, row)}
              >
                Record closing
              </button>
              <button
                type="button"
                className="text-danger font-semibold"
                onClick={async () => {
                  if (!confirm("Remove this pending deal?")) return;
                  try {
                    await updateDoc(doc(db, "userProfiles", uid), {
                      ["pipeline." + id]: deleteField(),
                    });
                  } catch {
                    setIssue("Could not remove this pending deal.");
                  }
                }}
              >
                Remove
              </button>
            </li>
          ))}
      </ul>
      <details>
        <summary>Add a pending deal</summary>
        <form
          className="tool-fields"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setIssue("");
            try {
              await setDoc(
                doc(db, "userProfiles", uid),
                { userId: uid, pipeline: { [crypto.randomUUID()]: draft } },
                { merge: true },
              );
              setDraft(blank());
            } catch {
              setIssue("Could not save the pending deal.");
            } finally {
              setBusy(false);
            }
          }}
        >
          <label>
            Property address
            <input
              required
              maxLength={250}
              value={draft.address}
              onChange={(e) => setDraft({ ...draft, address: e.target.value })}
            />
          </label>
          <label>
            Expected closing
            <input
              required
              type="date"
              value={draft.closeDate}
              onChange={(e) =>
                setDraft({ ...draft, closeDate: e.target.value })
              }
            />
          </label>
          <label>
            Expected sale price ($)
            <NumberField
              required
              step=".01"
              min=".01"
              value={draft.totalDealAmount}
              onValueChange={value =>
                setDraft({ ...draft, totalDealAmount: value })
              }
            />
          </label>
          <label>
            Your commission (%)
            <NumberField
              min="0"
              max="100"
              step="any"
              value={draft.commissionPercent}
              onValueChange={value =>
                setDraft({ ...draft, commissionPercent: value })
              }
            />
          </label>
          <button disabled={busy} className="action small">
            Save pending deal
          </button>
        </form>
      </details>
      {issue && <p role="alert">{issue}</p>}
    </section>
  );
}
