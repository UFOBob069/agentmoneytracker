"use client";

import { useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import NumberField from "../../components/NumberField";
import { estimateClosing, parseEstimate, type ClosingEstimate } from "../../lib/closingEstimate";
import { plans, track } from "../../lib/offer";
import styles from "./page.module.css";

const example: ClosingEstimate = { price: "400000", commission: "2.5", split: "20", fees: "400", reserve: "25", cap: "" };
const fields = {
  price: "Sale price ($)", commission: "Your commission rate (%)",
  split: "Brokerage share (%)", fees: "Fees and royalties ($)",
  reserve: "Set aside for taxes (%)", cap: "Remaining brokerage cap ($)",
} satisfies Record<keyof ClosingEstimate, string>;
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 0, maximumFractionDigits: 2 });

export default function Paycheck() {
  const [values, setValues] = useState(example);
  const edited = useRef(false);
  const valid = parseEstimate(values);
  const { gross, brokerage, taxes, takeHome } = estimateClosing(values);
  const rows = [
    [`Brokerage share · ${values.split || "0"}%`, brokerage], ["Fees and royalties", Number(values.fees)], [`Set aside for taxes · ${values.reserve || "0"}%`, taxes],
  ] as const;
  return (
    <form className={styles.card} action="/api/closing-estimate" method="post" onSubmit={() => {
      track("calculator_save");
      track("trial_cta_click", { page_path: "/my-commission", placement: "commission_estimate" });
    }}>
      <p className={styles.cardLabel} data-funnel-section="commission_estimate">{edited.current ? "Your closing estimate" : "Example closing"}</p>
      <dl className={styles.statement}>
        <div className={styles.gross}><dt>Commission check</dt><dd>{valid ? money.format(gross) : "—"}</dd></div>
        {rows.map(([label, amount]) => <div key={label}><dt>{label}</dt><dd>{valid ? money.format(-amount || 0) : "—"}</dd></div>)}
      </dl>
      <div className={styles.total} aria-live="polite">
        <span>Estimated take-home</span><strong>{valid ? money.format(takeHome) : "—"}</strong>
      </div>
      <details className={styles.editor}>
        <summary>Try my own numbers</summary>
        <div className={styles.fields}>
          {(Object.keys(fields) as (keyof ClosingEstimate)[]).map(key => (
            <label key={key}>{fields[key]}
              <NumberField name={key} value={values[key]} required={key !== "cap"} min={0}
                max={["commission", "split", "reserve"].includes(key) ? 100 : undefined}
                placeholder={key === "cap" ? "Optional" : undefined}
                onValueChange={value => {
                  if (!edited.current) { track("calculator_interaction"); edited.current = true; }
                  setValues(previous => ({ ...previous, [key]: value }));
                }} />
            </label>
          ))}
        </div>
        <p>Already capped? Enter $0 for the remaining cap. The tax percentage is a planning estimate.</p>
      </details>
      <button type="submit" className={styles.save} disabled={!valid}>Save my closing <ArrowRight size={18} aria-hidden="true" /></button>
      <p className={styles.terms}>Start a 30-day free trial to save deals and track expenses. Card required. Then {plans.monthly.price}/month on the monthly plan. Cancel anytime.</p>
    </form>
  );
}
