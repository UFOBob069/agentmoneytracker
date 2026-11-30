// Usage: node scripts/visitor-conversion.cjs first-visits.json
// Input: GA4/BigQuery JSON array or newline-delimited JSON with visitor_id and first_seen (UTC ISO).
const { readFileSync } = require("node:fs");
const { loadEnvConfig } = require("@next/env");
const Stripe = require("stripe");
const day = 86400000;
function cohorts(visits, firstPayments, now = Date.now()) {
  const seen = new Map(),
    groups = new Map(),
    converted = new Set();
  for (const row of visits) {
    const time = Date.parse(row.first_seen);
    if (!row.visitor_id || !Number.isFinite(time))
      throw Error("Invalid visit row");
    seen.set(
      row.visitor_id,
      Math.min(time, seen.get(row.visitor_id) ?? Infinity),
    );
  }
  for (const { visitor, at } of firstPayments) {
    const start = seen.get(visitor);
    if (start !== undefined && at >= start && at <= start + 45 * day)
      converted.add(visitor);
  }
  for (const [visitor, start] of seen) {
    if (start + 45 * day > now) continue;
    const week = new Date(start);
    week.setUTCDate(week.getUTCDate() - ((week.getUTCDay() + 6) % 7));
    const key = week.toISOString().slice(0, 10);
    const row = groups.get(key) || { week: key, visitors: 0, firstPaid: 0 };
    row.visitors++;
    if (converted.has(visitor)) row.firstPaid++;
    groups.set(key, row);
  }
  return [...groups.values()]
    .sort((a, b) => a.week.localeCompare(b.week))
    .map((row) => ({ ...row, rate: row.firstPaid / row.visitors }));
}
async function main() {
  const input = readFileSync(process.argv[2], "utf8")
    .replace(/^\uFEFF/, "")
    .trim();
  const visits = input.startsWith("[")
    ? JSON.parse(input)
    : input
        .split(/\r?\n/)
        .filter(Boolean)
        .map((line) => JSON.parse(line));
  loadEnvConfig(process.cwd());
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  const prices = [
    process.env.STRIPE_MONTHLY_PRICE_ID,
    process.env.STRIPE_YEARLY_PRICE_ID,
  ];
  if (prices.some((id) => !id?.startsWith("price_")))
    throw Error("Both prices are required");
  const subs = new Map(),
    first = new Map();
  for (const price of prices)
    for await (const sub of stripe.subscriptions.list({
      price,
      status: "all",
      limit: 100,
    }))
      subs.set(sub.id, sub);
  for (const sub of subs.values()) {
    for await (const invoice of stripe.invoices.list({
      subscription: sub.id,
      status: "paid",
      limit: 100,
    })) {
      if (!invoice.livemode || invoice.amount_paid <= 0) continue;
      const at = (invoice.status_transitions.paid_at || invoice.created) * 1000;
      if (at < (first.get(sub.customer)?.at ?? Infinity))
        first.set(sub.customer, { at, visitor: sub.metadata.visitor || null });
    }
  }
  console.log(JSON.stringify(cohorts(visits, [...first.values()]), null, 2));
}
module.exports = { cohorts };
if (require.main === module)
  main().catch((e) => {
    console.error("Report unavailable:", e.type || e.message);
    process.exitCode = 1;
  });
