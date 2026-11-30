"use client";
import { useState } from "react";
import { addDoc, collection, Timestamp } from "firebase/firestore";
import { db } from "../firebase";
export default function QuickSplit({
  uid,
  day,
  initial,
}: {
  uid: string;
  day: string;
  initial?: { split?: string; reserve?: string; cap?: string };
}) {
  const [split, setSplit] = useState(initial?.split ?? ""),
    [reserve, setReserve] = useState(initial?.reserve ?? ""),
    [cap, setCap] = useState(initial?.cap ?? ""),
    [start, setStart] = useState(day),
    [issue, setIssue] = useState(""),
    [busy, setBusy] = useState(false);
  async function save() {
    if (
      !split ||
      !reserve ||
      !start ||
      start > day ||
      [split, reserve].some(
        (v) => !Number.isFinite(+v) || +v < 0 || +v > 100,
      ) ||
      Number(cap) < 0
    ) {
      setIssue(
        "Enter percentages from 0 to 100 and a start date on or before closing.",
      );
      return;
    }
    setBusy(true);
    try {
      await addDoc(collection(db, "commissionSchedules"), {
        userId: uid,
        yearStart: Timestamp.fromDate(new Date(start + "T00:00:00")),
        commissionType: "percentage",
        companySplitPercent: Number(split),
        companySplitCap: Number(cap),
        companyUncapped: cap === "",
        royaltyPercent: 0,
        royaltyCap: 0,
        estimatedTaxPercent: Number(reserve),
        createdAt: Timestamp.now(),
      });
    } catch {
      setIssue("Could not save the split. Please retry.");
      setBusy(false);
    }
  }
  return (
    <fieldset className="md:col-span-2 notice">
      <legend>Set up your split</legend>
      <p>
        Save your brokerage terms here to calculate this closing. For royalties
        or flat-fee agreements, use Settings.
      </p>
      <div className="tool-fields">
        <label>
          Effective date
          <input
            type="date"
            value={start}
            max={day}
            onChange={(e) => setStart(e.target.value)}
          />
        </label>
        <label>
          Brokerage share (%)
          <input
            type="number"
            value={split}
            min="0"
            max="100"
            onChange={(e) => setSplit(e.target.value)}
          />
        </label>
        <label>
          Cap from effective date ($)
          <input
            placeholder="Uncapped"
            type="number"
            min="0"
            value={cap}
            onChange={(e) => setCap(e.target.value)}
          />
        </label>
        <label>
          Tax reserve (%)
          <input
            type="number"
            value={reserve}
            min="0"
            max="100"
            onChange={(e) => setReserve(e.target.value)}
          />
        </label>
      </div>
      <button
        type="button"
        className="action small"
        disabled={busy}
        onClick={save}
      >
        Apply split to my deal
      </button>
      {issue && <p role="alert">{issue}</p>}
    </fieldset>
  );
}
