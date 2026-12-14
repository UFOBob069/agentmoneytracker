"use client";

import { useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import NumberField from "../../components/NumberField";
import { estimateClosing, parseEstimate, type ClosingEstimate } from "../../lib/closingEstimate";
import { track } from "../../lib/offer";
import { useSubscription } from "../../hooks/useSubscription";
import styles from "./page.module.css";

const example: ClosingEstimate = { price: "400000", commission: "2.5", split: "20", fees: "400", reserve: "25", cap: "" };
const fields = {
  price: "Sale price ($)", commission: "Commission (%)",
  split: "Broker share (%)", fees: "Fees & royalties ($)",
  reserve: "Tax set-aside (%)", cap: "Cap left ($, optional)",
};
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 0, maximumFractionDigits: 2 });

export type SavedClosing = {
  id: string;
  estimate: ClosingEstimate;
  address: string;
  closeDate: string;
  closed: boolean;
};
type Props = {
  closing?: SavedClosing;
  onSave?: (row: SavedClosing) => Promise<void>;
};

export default function Paycheck({ closing, onSave }: Props) {
  const { active } = useSubscription();
  const [values, setValues] = useState(closing?.estimate ?? example);
  const [busy, setBusy] = useState(false);
  const edited = useRef(false);
  const valid = parseEstimate(values);
  const { gross, brokerage, taxes, takeHome } = estimateClosing(values);
  const rows = [
    ["Commission check", gross], ["Brokerage share", -brokerage],
    ["Fees and royalties", -Number(values.fees)], ["Set aside for taxes", -taxes],
  ] as const;
  return (
    <form className={styles.card} action="/api/closing-estimate" method="post" onSubmit={async event => {
      if (closing && onSave) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        setBusy(true);
        try {
          await onSave({
            ...closing, estimate: values, address: String(form.get("address")),
            closeDate: String(form.get("closeDate")), closed: closing.closed || form.has("closed"),
          });
        } finally {
          setBusy(false);
        }
        return;
      }
      track("calculator_save");
      if (!active) track("free_cta_click", { page_path: "/my-commission", placement: "commission_estimate" });
    }}>
      <p className={styles.cardLabel} data-funnel-section="commission_estimate">{closing ? "Closing details" : edited.current ? "Your closing estimate" : "Edit this example"}</p>
      <fieldset disabled={busy} className={styles.fields}>
        {(Object.keys(fields) as (keyof ClosingEstimate)[]).map(key => (
          <label key={key}>{fields[key]}
            <NumberField name={key} value={values[key]} required={key !== "cap"} min={0}
              max={["commission", "split", "reserve"].includes(key) ? 100 : undefined}
              placeholder={key === "cap" ? "Uncapped" : undefined}
              onValueChange={value => {
                if (!edited.current) {
                  track("calculator_interaction", { placement: closing ? "workspace" : "commission_estimate" });
                  edited.current = true;
                }
                setValues(previous => ({ ...previous, [key]: value }));
              }} />
          </label>
        ))}
        {closing && <>
          <label>Property or nickname<input name="address" defaultValue={closing.address} maxLength={250} placeholder="Oak Street" /></label>
          <label>Closing date<input name="closeDate" type="date" required defaultValue={closing.closeDate} /></label>
        </>}
      </fieldset>
      <dl className={styles.statement}>
        {rows.map(([label, amount]) => <div key={label}><dt>{label}</dt><dd>{valid ? money.format(amount || 0) : "—"}</dd></div>)}
      </dl>
      <div className={styles.total} aria-live="polite">
        <span>Estimated take-home</span><strong>{valid ? money.format(takeHome) : "—"}</strong>
      </div>
      {closing && !closing.closed && <label className="flex gap-2 items-center mb-4">
        <input type="checkbox" name="closed" disabled={busy} />Record this deal as closed
      </label>}
      <button type="submit" className="action w-full" disabled={!valid || busy}>
        {busy ? "Saving…" : closing ? "Save changes" : active ? "Save to my deals" : "Save my closing for free"} <ArrowRight size={19} aria-hidden="true" />
      </button>
      {!closing && !active && <p className={styles.terms}><strong>No card required.</strong> Save one closing and run unlimited estimates.</p>}
      <p className={styles.terms}>Already capped? Enter $0 for cap left. Your tax set-aside is an estimate.</p>
    </form>
  );
}
