import { percentageClosing } from "./commission";

export const calculatorDefaults = {
  price: "525000",
  commission: "2.5",
  split: "20",
  fees: "350",
  reserve: "25",
  cap: "600",
};
export type ClosingEstimate = typeof calculatorDefaults;

export function parseEstimate(input: unknown): ClosingEstimate | null {
  if (!input || typeof input !== "object") return null;
  const values = {} as ClosingEstimate;
  for (const key of Object.keys(
    calculatorDefaults,
  ) as (keyof ClosingEstimate)[]) {
    const raw = (input as Record<string, unknown>)[key];
    if (key === "cap" && raw === "") {
      values.cap = "";
      continue;
    }
    if (typeof raw !== "string" || !raw.trim() || raw.length > 32) return null;
    // Native form posts carry the displayed grouping, including when JavaScript is off.
    if (raw.includes(",") && !/^\d{1,3}(?:,\d{3})+(?:\.\d*)?$/.test(raw)) return null;
    const n = Number(raw.replace(/,/g, ""));
    if (
      !Number.isFinite(n) ||
      n < 0 ||
      n > Number.MAX_SAFE_INTEGER ||
      (["commission", "split", "reserve"].includes(key) && n > 100)
    )
      return null;
    values[key] = String(n);
  }
  return values;
}

export function estimateClosing(values: ClosingEstimate) {
  return percentageClosing({
    price: Number(values.price),
    percent: Number(values.commission),
    split: Number(values.split),
    cap: values.cap === "" ? Infinity : Number(values.cap),
    fees: Number(values.fees),
    reserve: Number(values.reserve),
  });
}
