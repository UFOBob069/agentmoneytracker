// Read-only report. Uses the prices and Stripe account configured for this checkout.
const { loadEnvConfig } = require("@next/env");
const Stripe = require("stripe");
loadEnvConfig(process.cwd());
async function main() {
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  const prices = [
    process.env.STRIPE_MONTHLY_PRICE_ID,
    process.env.STRIPE_YEARLY_PRICE_ID,
  ];
  if (prices.some((id) => !id?.startsWith("price_")))
    throw Error("Both Stripe prices are required");
  const subscriptions = new Map(),
    payments = new Map(),
    states = {};
  for (const price of prices) {
    for await (const sub of stripe.subscriptions.list({
      price,
      status: "all",
      limit: 100,
    }))
      subscriptions.set(sub.id, sub);
  }
  let matured = 0,
    maturedPaid = 0;
  for (const sub of subscriptions.values()) {
    states[sub.status] = (states[sub.status] || 0) + 1;
    const member = payments.get(sub.customer) || new Map();
    let paidInWindow = false;
    for await (const invoice of stripe.invoices.list({
      subscription: sub.id,
      status: "paid",
      limit: 100,
    })) {
      if (invoice.amount_paid <= 0) continue;
      const at = invoice.status_transitions.paid_at || invoice.created;
      member.set(invoice.id, at);
      if (at >= sub.created && at <= sub.created + 45 * 86400)
        paidInWindow = true;
    }
    if (sub.created + 45 * 86400 <= Date.now() / 1000) {
      matured++;
      if (paidInWindow) maturedPaid++;
    }
    payments.set(sub.customer, member);
  }
  const customers = [...payments.values()].filter((invoices) => invoices.size);
  console.log(
    JSON.stringify(
      {
        asOf: new Date().toISOString(),
        configuredPriceSubscriptionStatuses: states,
        customersWithPositivePaidInvoice: customers.length,
        positivePaidInvoices: customers.reduce(
          (total, invoices) => total + invoices.size,
          0,
        ),
        customersWithMultiplePositiveInvoices: customers.filter(
          (invoices) => invoices.size > 1,
        ).length,
        subscriptionsAtLeast45DaysOld: matured,
        subscriptionsPaidWithin45Days: maturedPaid,
        matureSubscriptionToPaymentRate: matured ? maturedPaid / matured : null,
      },
      null,
      2,
    ),
  );
}
main().catch((e) => {
  console.error("Report unavailable:", e.type || e.name);
  process.exitCode = 1;
});
