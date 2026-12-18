import { percentageClosing } from "./commission";
import type { ClosingEstimate } from "./closingEstimate";

export type Model =
  "exp" | "kw" | "real" | "remax" | "tax" | "income" | "expenses";
export const fields = {
  price: ["Sale price ($)", 400000],
  commission: ["Your side’s rate (%)", 2.5],
  split: ["Broker share (%)", 20],
  fees: ["Other closing fees ($)", 150],
  reserve: ["Set aside for taxes (%)", 25],
  limit: ["Annual cap ($)", 16000],
  paid: ["Paid toward cap ($)", 14900],
  cap: ["Company dollar left ($)", 1200],
  royalty: ["Royalty (%)", 6],
  royaltyLeft: ["Royalty cap left ($)", 250],
  cappedFee: ["Post-cap sale fee ($)", 285],
  desk: ["Monthly desk fee ($)", 750],
  count: ["Closings per month", 2],
  saved: ["Already set aside ($)", 800],
  goal: ["Monthly take-home goal ($)", 8000],
  overhead: ["Monthly business costs ($)", 600],
  dues: ["Annual MLS & board dues ($)", 1200],
  insurance: ["Annual E&O insurance ($)", 480],
  software: ["Monthly tools & marketing ($)", 200],
  listing: ["Photos, signs & staging ($)", 450],
} as const;
export type Field = keyof typeof fields;
export type Inputs = Partial<Record<Field, string>>;
const extras: Record<Model, Field[]> = {
  exp: ["limit", "paid"],
  kw: ["cap", "royalty", "royaltyLeft"],
  real: ["limit", "paid", "cappedFee"],
  remax: ["desk", "count"],
  tax: ["saved"],
  income: ["count", "overhead", "goal"],
  expenses: ["dues", "insurance", "software", "listing", "count"],
};
export function toolFields(model: Model): Field[] {
  return ["price", "commission", "split", "fees", ...extras[model], "reserve"];
}
export function defaults(model: Model): Inputs {
  const result: Inputs = Object.fromEntries(
    toolFields(model).map((key) => [key, String(fields[key][1])]),
  );
  if (model === "real")
    return {
      ...result,
      limit: "12000",
      paid: "11800",
      split: "15",
      fees: "50",
    };
  if (model === "kw") return { ...result, split: "30" };
  if (model === "remax") return { ...result, split: "5" };
  return result;
}
const cents = (n: number) => Math.round(n * 100) / 100;
export function calculate(model: Model, values: Inputs) {
  const n = (key: Field) => Number(values[key] ?? 0);
  for (const key of toolFields(model)) {
    if (
      !values[key] ||
      !/^\d+(?:\.\d*)?$/.test(values[key]!) ||
      n(key) > 1e10 ||
      (fields[key][0].includes("%") && n(key) > 100) ||
      (key === "count" &&
        (!Number.isInteger(n(key)) || n(key) < 1 || n(key) > 1000))
    )
      return null;
  }
  const cap =
    model === "kw"
      ? cents(n("cap"))
      : model === "real" || model === "exp"
        ? Math.max(0, cents(n("limit") - n("paid")))
        : Infinity;
  const parts = {
    price: n("price"),
    percent: n("commission"),
    split: n("split"),
    cap,
    fees: cents(n("fees")),
    reserve: n("reserve"),
  };
  const base = percentageClosing({
    ...parts,
    royalty: n("royalty"),
    royaltyCap: cents(n("royaltyLeft")),
  });
  const count = n("count") || 1;
  const monthly = cents(
    (n("dues") + n("insurance")) / 12 +
      n("software") +
      n("desk") +
      n("overhead"),
  );
  const allocated = cents(monthly / count);
  const supplement =
    model === "real" && base.brokerage >= cap
      ? Math.max(
          0,
          cents(
            Math.min(n("cappedFee"), cents((base.gross * parts.split) / 100)) -
              base.brokerage,
          ),
        )
      : 0;
  const totalFees = cents(
    parts.fees + allocated + n("listing") + base.royaltyUsed + supplement,
  );
  const final = percentageClosing({ ...parts, fees: totalFees });
  const rows: [string, number][] = [
    ["Gross commission", base.gross],
    ["Broker share", -base.brokerage],
    ["Closing fees", -parts.fees],
  ];
  if (model === "kw") rows.push(["Royalty", -base.royaltyUsed]);
  if (model === "real") rows.push(["Post-cap fee adjustment", -supplement]);
  if (model === "expenses") rows.push(["Listing costs", -n("listing")]);
  if (values.count) rows.push(["Monthly costs per deal", -allocated]);
  rows.push(["Set aside for taxes", -final.taxes]);
  let highlight: [string, number] = ["Estimated take-home", final.takeHome];
  const insights: [string, number][] = [];
  if (Number.isFinite(cap))
    insights.push(["Cap left after closing", cents(cap - base.brokerage)]);
  if (model === "kw")
    insights.push([
      "Royalty cap left",
      cents(n("royaltyLeft") - base.royaltyUsed),
    ]);
  if (model === "exp")
    insights.push([
      "Split saved on this deal",
      cents(cents((base.gross * parts.split) / 100) - base.brokerage),
    ]);
  if (model === "remax")
    insights.push(["Desk fees per year", cents(monthly * 12)]);
  if (model === "tax") {
    highlight = [
      "Still to set aside",
      Math.max(0, cents(final.taxes - n("saved"))),
    ];
    insights.push(["Take-home after full set-aside", final.takeHome]);
  }
  if (model === "income") {
    highlight = ["Monthly take-home", cents(final.takeHome * count)];
    insights.push(
      ["Take-home per deal", final.takeHome],
      ["Above / below goal", cents(highlight[1] - n("goal"))],
    );
  }
  if (model === "expenses") {
    highlight = ["Expenses per closing", totalFees];
    insights.push(
      ["Fixed costs per month", monthly],
      ["Take-home per deal", final.takeHome],
    );
  }
  // The workspace stores a single closing. Fold modeled costs into its existing fee field.
  const estimate: ClosingEstimate = {
    price: values.price!,
    commission: values.commission!,
    split: values.split!,
    fees: String(totalFees),
    reserve: values.reserve!,
    cap: Number.isFinite(cap) ? String(cap) : "",
  };
  return { rows, highlight, insights, estimate, takeHome: final.takeHome };
}
