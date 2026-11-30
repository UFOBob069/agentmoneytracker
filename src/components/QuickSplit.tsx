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
    [start, setStart] = useState(day.slice(0, 4) + "-01-01"),
    [issue, setIssue] = useState(""),
    [busy, setBusy] = useState(false);
  const [step, setStep] = useState(1),
    [brokerage, setBrokerage] = useState("");
  const [royalty, setRoyalty] = useState(""),
    [royaltyCap, setRoyaltyCap] = useState("");
  const validTerms =
    !!brokerage.trim() &&
    !!start &&
    start <= day &&
    [split, reserve].every(
      (v) => v.trim() !== "" && Number.isFinite(+v) && +v >= 0 && +v <= 100,
    );
  async function save() {
    if (
      !split ||
      !reserve ||
      !start ||
      start > day ||
      [split, reserve].some(
        (v) => !Number.isFinite(+v) || +v < 0 || +v > 100,
      ) ||
      Number(royalty) < 0 ||
      Number(royalty) > 100 ||
      (Number(royalty) > 0 && !(Number(royaltyCap) > 0)) ||
      Number(cap) < 0
    ) {
      setIssue(
        "Check the percentages and caps. Enter a positive royalty cap when you include a royalty.",
      );
      return;
    }
    setBusy(true);
    try {
      await addDoc(collection(db, "commissionSchedules"), {
        userId: uid,
        brokerage: brokerage.trim(),
        yearStart: Timestamp.fromDate(new Date(start + "T00:00:00")),
        commissionType: "percentage",
        companySplitPercent: Number(split),
        companySplitCap: Number(cap),
        companyUncapped: cap === "",
        royaltyPercent: Number(royalty),
        royaltyCap: Number(royaltyCap),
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
      <legend>
        Step {step} of 3 ·{" "}
        {step === 1 ? "Your brokerage and split" : "Your brokerage cap"}
      </legend>
      {step === 1 ? (
        <div className="tool-fields">
          <label>
            Brokerage name
            <input
              value={brokerage}
              onChange={(e) => setBrokerage(e.target.value)}
              maxLength={120}
            />
          </label>
          <label>
            Commission year starts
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
              min="0"
              max="100"
              value={split}
              onChange={(e) => setSplit(e.target.value)}
            />
          </label>
          <label>
            Tax reserve (%)
            <input
              type="number"
              min="0"
              max="100"
              value={reserve}
              onChange={(e) => setReserve(e.target.value)}
            />
          </label>
        </div>
      ) : (
        <div className="tool-fields">
          <label>
            Brokerage cap for this schedule ($)
            <input
              type="number"
              min="0"
              placeholder="Uncapped"
              value={cap}
              onChange={(e) => setCap(e.target.value)}
            />
          </label>
          <label>
            Royalty (%) · optional
            <input
              type="number"
              min="0"
              max="100"
              step="any"
              value={royalty}
              onChange={(e) => setRoyalty(e.target.value)}
            />
          </label>
          {Number(royalty) > 0 && (
            <label>
              Royalty cap ($)
              <input
                type="number"
                min="0.01"
                step=".01"
                value={royaltyCap}
                onChange={(e) => setRoyaltyCap(e.target.value)}
              />
            </label>
          )}
          <p>
            Leave the brokerage cap blank for an uncapped split. For a fixed-fee
            agreement, use Settings.
          </p>
        </div>
      )}
      <div className="actions">
        {step === 2 && (
          <button
            type="button"
            className="secondary"
            onClick={() => setStep(1)}
          >
            Back
          </button>
        )}
        <button
          type="button"
          className="action small"
          disabled={busy}
          onClick={() => {
            if (step === 2) {
              void save();
              return;
            }
            if (!validTerms) {
              setIssue(
                "Enter your brokerage, effective date, and percentages between 0 and 100.",
              );
              return;
            }
            setIssue("");
            setStep(2);
          }}
        >
          {step === 1 ? "Continue to cap" : "Save split and enter first deal"}
        </button>
      </div>
      {issue && <p role="alert">{issue}</p>}
    </fieldset>
  );
}
