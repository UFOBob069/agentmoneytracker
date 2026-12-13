import "server-only";
import type Stripe from "stripe";
import { invoices, payments, validCode } from "./closingCircle";
import { adminDb } from "./firebaseAdmin";
import { stripe } from "./stripe";

async function netCardReceipts(client: Stripe, invoice: string) {
  let receipts = 0;
  for await (const row of client.invoicePayments.list({
    invoice,
    status: "paid",
    expand: [
      "data.payment.payment_intent.latest_charge",
      "data.payment.charge",
    ],
  })) {
    const intent = row.payment.payment_intent;
    const charge =
      row.payment.charge ||
      (typeof intent === "object" && intent?.latest_charge);
    if (!charge) continue;
    const card =
      typeof charge === "string"
        ? await client.charges.retrieve(charge)
        : charge;
    let disputed = 0;
    if (card.disputed) {
      const disputes = await client.disputes.list({ charge: card.id });
      disputed = disputes.data
        .filter((d) => !["won", "warning_closed"].includes(d.status))
        .reduce((sum, d) => sum + d.amount, 0);
    }
    receipts += Math.min(
      row.amount_paid || 0,
      Math.max(0, card.amount - card.amount_refunded - disputed),
    );
  }
  return receipts;
}

export async function recordPartnerInvoice(
  invoice: Stripe.Invoice,
  code: string,
) {
  if (
    !invoice.id ||
    !invoice.livemode ||
    !invoice.amount_paid ||
    invoice.currency !== "usd" ||
    !validCode(code)
  )
    return;
  const id = invoice.id;
  const tax =
    invoice.total_taxes?.reduce((sum, item) => sum + item.amount, 0) || 0;
  const ref = invoices.doc(id);
  await adminDb.runTransaction(async (tx) => {
    const previous = await tx.get(ref);
    // Earlier invoices have no stored rate. Keep their original rate on refunds and disputes.
    const ratePercent = previous.exists ? previous.get("ratePercent") ?? 15 : 30;
    if (!stripe) throw Error("Billing unavailable.");
    const net = Math.min(
      invoice.amount_paid,
      await netCardReceipts(stripe, id),
    );
    const eligible = Math.round(
      (net * Math.max(0, invoice.amount_paid - tax)) / invoice.amount_paid,
    );
    tx.set(ref, {
      code,
      ratePercent,
      cents: Math.round(eligible * ratePercent / 100),
      paidAt: invoice.status_transitions.paid_at || invoice.created,
    });
  });
}

export async function reconcileCharge(client: Stripe, charge: Stripe.Charge) {
  if (!charge.livemode || !charge.payment_intent) return;
  const intent =
    typeof charge.payment_intent === "string"
      ? charge.payment_intent
      : charge.payment_intent.id;
  for await (const payment of client.invoicePayments.list({
    payment: { type: "payment_intent", payment_intent: intent },
  })) {
    const id =
      typeof payment.invoice === "string"
        ? payment.invoice
        : payment.invoice.id;
    if (!id) continue;
    const invoice = await client.invoices.retrieve(id);
    const details = invoice.parent?.subscription_details;
    const code =
      details?.metadata?.partnerCode ||
      (await invoices.doc(id).get()).get("code");
    if (code) await recordPartnerInvoice(invoice, code);
  }
}

export async function partnerStatement(
  code: string,
  tx?: FirebaseFirestore.Transaction,
) {
  const salesQuery = invoices.where("code", "==", code);
  const payoutsQuery = payments.where("code", "==", code);
  const [sales, payouts] = await Promise.all([
    tx ? tx.get(salesQuery) : salesQuery.get(),
    tx ? tx.get(payoutsQuery) : payoutsQuery.get(),
  ]);
  let available = 0,
    pending = 0;
  const paid = payouts.docs.reduce(
    (sum, doc) => sum + Number(doc.get("cents")),
    0,
  );
  for (const doc of sales.docs) {
    const earned = Number(doc.get("cents"));
    if (Date.now() / 1000 - Number(doc.get("paidAt")) >= 30 * 86400)
      available += earned;
    else pending += earned;
  }
  return { available: available - paid, pending, paid };
}
