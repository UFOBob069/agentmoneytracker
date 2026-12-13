"use client";
import NumberField from "./NumberField";
import { estimateClosing, calculatorDefaults } from "../lib/closingEstimate";
import Link from "next/link";
import { useSubscription } from "../hooks/useSubscription";
import { useRef, useState } from "react";
import { track } from "../lib/offer";
export default function ClosingCalculator() {
  const { active } = useSubscription();
  const edited = useRef(false);
  const [values, set] = useState(calculatorDefaults);
  const {
    gross,
    brokerage: share,
    taxes: reserve,
    takeHome,
  } = estimateClosing(values);
  const money = (n: number) =>
    n.toLocaleString("en-US", { style: "currency", currency: "USD" });
  const labels = {
    price: "Sale price ($)",
    commission: "Commission earned (%)",
    split: "Brokerage share (%)",
    fees: "Transaction fees ($)",
    reserve: "Set aside for taxes (%)",
    cap: "Remaining brokerage cap ($, optional)",
  };
  return (
    <form
      action="/api/closing-estimate"
      method="post"
      onSubmit={() => track("calculator_save")}
    >
      <div className="tool-fields">
        {(Object.keys(labels) as (keyof typeof labels)[]).map((k) => (
          <label key={k}>
            {labels[k]}
            <NumberField
              name={k}
              required={k !== "cap"}
              min="0"
              max={
                ["commission", "split", "reserve"].includes(k) ? 100 : undefined
              }
              step="any"
              value={values[k]}
              onValueChange={value => {
                if (!edited.current) {
                  edited.current = true;
                  track("calculator_interaction");
                }
                set({ ...values, [k]: value });
              }}
            />
          </label>
        ))}
      </div>
      <dl className="my-4">
        {[
          ["Gross commission", gross],
          ["Brokerage share", share],
          ["Transaction fees", Number(values.fees)],
          ["Amount set aside for taxes", reserve],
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
      <button className="action">{active ? "Save to my deals" : "Save my closing for free"} →</button>
      {!active && <p className="fine">
        One saved closing is free. No card required. <Link href="/pricing">View pricing</Link>
      </p>}
    </form>
  );
}
