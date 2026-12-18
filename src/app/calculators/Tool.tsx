"use client";
import { useRef, useState } from "react";
import { ArrowRight, RotateCcw } from "lucide-react";
import NumberField from "@/components/NumberField";
import { useSubscription } from "@/hooks/useSubscription";
import {
  calculate,
  defaults,
  fields,
  toolFields,
  type Model,
} from "@/lib/agentTools";
import { track } from "@/lib/offer";
import s from "./tools.module.css";

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
export default function Tool({ model, hint }: { model: Model; hint: string }) {
  const { active } = useSubscription();
  const [inputs, setInputs] = useState(() => defaults(model));
  const edited = useRef(false);
  const result = calculate(model, inputs);
  const placement = "calculator_" + model;
  return (
    <form
      className={s.tool}
      method="post"
      action="/api/closing-estimate"
      aria-label="Closing estimate"
      onSubmit={(e) => {
        if (!result) {
          e.preventDefault();
          return;
        }
        track("calculator_save", { placement });
        if (!active)
          track("free_cta_click", { placement, page_path: location.pathname });
      }}
    >
      <div className={s.inputs}>
        <div className={s.row}>
          <h2>Edit the example</h2>
          <button type="button" onClick={() => setInputs(defaults(model))}>
            <RotateCcw size={14} /> Reset
          </button>
        </div>
        <div className={s.fields}>
          {toolFields(model).map((key) => (
            <label key={key}>
              {fields[key][0]}
              <NumberField
                required
                min={key === "count" ? 1 : 0}
                max={
                  key === "count"
                    ? 1000
                    : fields[key][0].includes("%")
                      ? 100
                      : 1e10
                }
                step={key === "count" ? 1 : "any"}
                value={inputs[key]}
                onValueChange={(v) => {
                  if (!edited.current) {
                    track("calculator_interaction", { placement });
                    edited.current = true;
                  }
                  setInputs((old) => ({ ...old, [key]: v }));
                }}
              />
            </label>
          ))}
        </div>
        <p>{hint}</p>
      </div>
      <section className={s.statement} data-funnel-section="calculator">
        <div aria-live="polite" aria-atomic="true" className={s.amount}>
          {result?.highlight[0] ?? "Check your numbers"}
          <strong>{result ? usd.format(result.highlight[1]) : "—"}</strong>
        </div>
        {result ? (
          <>
            <p className={s.caption}>One closing</p>
            <dl>
              {[...result.rows, ...result.insights].map(([label, value]) => (
                <div className={s.row} key={label}>
                  <dt>{label}</dt>
                  <dd>{usd.format(value || 0)}</dd>
                </div>
              ))}
            </dl>
            {Object.entries(result.estimate).map(([name, value]) => (
              <input key={name} type="hidden" name={name} value={value} />
            ))}
          </>
        ) : (
          <p>
            Complete each field. Percentages must be between 0 and 100. Use a
            positive whole number for closings.
          </p>
        )}
        <button className="action" type="submit" disabled={!result}>
          {active ? "Save to my deals" : "Save my closing for free"}
          <ArrowRight size={18} />
        </button>
        <small>
          {!active && "No card required. "}Saves one deal with modeled costs
          combined under fees.{" "}
          {model === "tax" && "Your savings balance stays here."}
        </small>
      </section>
    </form>
  );
}
