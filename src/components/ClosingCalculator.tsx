"use client";

import { useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import NumberField from "./NumberField";
import { useSubscription } from "../hooks/useSubscription";
import { calculatorDefaults, estimateClosing, parseEstimate, type ClosingEstimate } from "../lib/closingEstimate";
import { track } from "../lib/offer";
import styles from "./ClosingCalculator.module.css";

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const labels = {
  price: "Sale price ($)",
  commission: "Commission (%)",
  split: "Broker share (%)",
  fees: "Fees ($)",
  reserve: "Tax set-aside (%)",
  cap: "Cap left ($, optional)",
};

const examples = {
  home: { ...calculatorDefaults, cap: "" },
  agents: { ...calculatorDefaults, price: "600000", fees: "400", cap: "" },
  calculator: calculatorDefaults,
};

export default function ClosingCalculator({ placement = "calculator" }: { placement?: keyof typeof examples }) {
  const { active } = useSubscription();
  const edited = useRef(false);
  const [values, setValues] = useState(examples[placement]);
  const [previousCap, setPreviousCap] = useState("");
  const valid = parseEstimate(values);
  const { gross, brokerage, taxes, takeHome } = estimateClosing(values);
  const capped = values.cap !== "" && Number(values.cap) === 0;
  const capGain = capped
    ? takeHome - estimateClosing({ ...values, cap: previousCap }).takeHome
    : estimateClosing({ ...values, cap: "0" }).takeHome - takeHome;
  const parts = [
    { label: "Brokerage", amount: brokerage, color: "#85c9ee" },
    { label: "Fees", amount: Number(values.fees), color: "#f5a48d" },
    { label: "Tax set-aside · " + values.reserve + "%", amount: taxes, color: "#ffda85" },
  ];

  function update(changes: Partial<ClosingEstimate>) {
    if (changes.cap === "0" && !capped) setPreviousCap(values.cap);
    if (!edited.current) {
      track("calculator_interaction", { placement });
      edited.current = true;
    }
    setValues(current => ({ ...current, ...changes }));
  }

  function field(key: keyof ClosingEstimate) {
    const percent = ["commission", "split", "reserve"].includes(key);
    return (
      <label>
        {labels[key]}
        <NumberField
          name={key}
          required={key !== "cap"}
          min={0}
          max={percent ? 100 : undefined}
          placeholder={key === "cap" ? "Uncapped" : undefined}
          value={values[key]}
          onValueChange={value => update({ [key]: value })}
        />
      </label>
    );
  }

  return (
    <form
      className={styles.calculator}
      aria-label="Commission calculator"
      action="/api/closing-estimate"
      method="post"
      onSubmit={() => {
        track("calculator_save", { placement });
        if (!active) track("free_cta_click", { page_path: location.pathname, placement: "calculator" });
      }}
    >
      <div className={styles.inputs}>
        {placement !== "calculator" && <>
          <p className="eyebrow">Free commission calculator</p>
          <h2 data-funnel-section="calculator">{placement === "home" ? "What can you pay yourself?" : "Try your next closing."}</h2>
        </>}
        <div className={styles.fields}>{field("price")}{field("commission")}</div>
        <fieldset className={styles.splits}>
          <legend>Your split <span>(you / broker)</span></legend>
          <div>
            {[30, 20, 10].map(share => (
              <button key={share} type="button"
                aria-pressed={!capped && Number(values.split) === share}
                onClick={() => update({ split: String(share), cap: capped ? previousCap : values.cap })}>
                {100 - share}/{share}
              </button>
            ))}
            <button type="button" aria-pressed={capped} onClick={() => update({ cap: capped ? previousCap : "0" })}>
              At cap
            </button>
          </div>
          {valid && capGain >= 0.01 && (
            <p className={styles.gain}>
              {capped ? "You keep " : "At cap, you’d keep "}
              <strong>{money.format(capGain)} more</strong>{capped ? " at cap." : "."}
            </p>
          )}
        </fieldset>
        <details open={placement === "calculator"}>
          <summary>Adjust split, fees, cap &amp; taxes</summary>
          <div className={styles.fields}>
            {field("split")}{field("fees")}{field("cap")}{field("reserve")}
          </div>
          <small>Leave the cap blank for an uncapped split. Enter $0 if you’ve hit your cap.</small>
        </details>
      </div>
      <div className={styles.statement} data-closing-result>
        <div className={styles.total} aria-live="polite" aria-atomic="true">
          Estimated take-home
          <strong>{valid ? money.format(takeHome) : "—"}</strong>
        </div>
        {valid && gross > 0 && takeHome >= 0 && (
          <div className={styles.bar} aria-hidden="true">
            <span style={{ flexGrow: takeHome }} />
            {parts.map(part => <span key={part.label} style={{ flexGrow: part.amount, backgroundColor: part.color }} />)}
          </div>
        )}
        <dl>
          <div><dt>Gross commission</dt><dd>{valid ? money.format(gross) : "—"}</dd></div>
          {parts.map(({ label, amount, color }) => (
            <div key={label}>
              <dt><i aria-hidden="true" style={{ backgroundColor: color }} />{label}</dt>
              <dd>{valid ? money.format(-amount || 0) : "—"}</dd>
            </div>
          ))}
        </dl>
        <button type="submit" disabled={!valid} className={styles.save}>
          {active ? "Save to my deals" : "Save my closing for free"} <ArrowRight size={19} aria-hidden="true" />
        </button>
        {!active && <small>One closing free. No card required. <Link href="/pricing">Pricing</Link></small>}
      </div>
    </form>
  );
}
