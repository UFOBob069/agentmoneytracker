"use client";
import { percentageClosing } from "../lib/commission";
import Link from "next/link";
import { useState } from "react";
import { auth } from "../firebase";
import { track } from "../lib/offer";
export default function ClosingCalculator() {
  const [values, set] = useState({
    price: "400000",
    commission: "3",
    split: "20",
    fees: "300",
    reserve: "25",
    cap: "",
  });
  const {
    gross,
    brokerage: share,
    taxes: reserve,
    takeHome,
  } = percentageClosing({
    price: Number(values.price),
    percent: Number(values.commission),
    split: Number(values.split),
    cap: values.cap === "" ? Infinity : Number(values.cap),
    fees: Number(values.fees),
    reserve: Number(values.reserve),
  });
  const money = (n: number) =>
    n.toLocaleString("en-US", { style: "currency", currency: "USD" });
  const labels = {
    price: "Sale price ($)",
    commission: "Commission earned (%)",
    split: "Brokerage share (%)",
    fees: "Transaction fees ($)",
    reserve: "Tax reserve (%)",
    cap: "Remaining brokerage cap ($, optional)",
  };
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          sessionStorage.setItem("closingEstimate", JSON.stringify(values));
        } catch {
          /* Saving is optional when browser storage is unavailable. */
        }
        track("calculator_save");
        await auth.authStateReady();
        location.assign(auth.currentUser ? "/deals" : "/signup?next=%2Fdeals");
      }}
    >
      <div className="tool-fields">
        {(Object.keys(labels) as (keyof typeof labels)[]).map((k) => (
          <label key={k}>
            {labels[k]}
            <input
              type="number"
              required={k !== "cap"}
              min="0"
              max={
                ["commission", "split", "reserve"].includes(k) ? 100 : undefined
              }
              step="any"
              value={values[k]}
              onChange={(e) => set({ ...values, [k]: e.target.value })}
            />
          </label>
        ))}
      </div>
      <dl className="my-4">
        {[
          ["Gross commission", gross],
          ["Brokerage share", share],
          ["Transaction fees", Number(values.fees)],
          ["Estimated tax reserve", reserve],
        ].map(([label, value]) => (
          <div className="flex justify-between py-1" key={label}>
            <dt>{label}</dt>
            <dd>{money(Number(value))}</dd>
          </div>
        ))}
      </dl>
      <p className="result" aria-live="polite">
        Estimated take-home <strong>{money(takeHome)}</strong>
      </p>
      <button className="action">Save this estimate to my deals →</button>
      <p className="fine">
        Saving requires an account and an active trial or subscription. Review
        the deal before recording it. <Link href="/#pricing">View pricing</Link>
      </p>
    </form>
  );
}
