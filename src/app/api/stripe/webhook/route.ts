import { recordPartnerInvoice, reconcileCharge } from "@/lib/partnerStatement";
import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { createHash } from "node:crypto";
import { stripe } from "../../../../lib/stripe";
import { adminDb } from "../../../../lib/firebaseAdmin";

// A stable transaction ID deduplicates webhook retries, tabs and repeat visits.
// Only this opaque identifier, currency and value are sent to Google Ads.
function receiptId(kind: string, subscription: string) {
  return createHash("sha256")
    .update(kind + ":" + subscription)
    .digest("hex")
    .slice(0, 32);
}

export async function POST(request: Request) {
  if (!stripe || !process.env.STRIPE_WEBHOOK_SECRET)
    return new Response("Webhook unavailable", { status: 503 });
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(
      await request.text(),
      request.headers.get("stripe-signature") || "",
      process.env.STRIPE_WEBHOOK_SECRET,
    );
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }
  try {
    if (
      event.type === "invoice.paid" ||
      event.type === "invoice.payment_succeeded"
    ) {
      const invoice = event.data.object;
      const legacy = invoice as typeof invoice & { subscription?: string };
      const subId =
        invoice.parent?.subscription_details?.subscription ??
        legacy.subscription;
      if (invoice.id && invoice.amount_paid > 0 && typeof subId === "string") {
        const sub = await stripe.subscriptions.retrieve(subId);
        if (sub.metadata.userId) {
          if (sub.metadata.partnerCode)
            await recordPartnerInvoice(invoice, sub.metadata.partnerCode);
          await adminDb
            .collection("billingInvoices")
            .doc(invoice.id)
            .set({
              userId: sub.metadata.userId,
              visitor: sub.metadata.visitor || null,
              subscriptionId: subId,
              amountPaid: invoice.amount_paid,
              currency: invoice.currency,
              paidAt: new Date(
                (invoice.status_transitions.paid_at ?? event.created) * 1000,
              ),
              live: event.livemode,
            });
          if (
            event.livemode &&
            sub.metadata.adsAcquisition === "v1" &&
            invoice.currency === "usd"
          ) {
            const ref = adminDb
              .collection("userSubscriptions")
              .doc(sub.metadata.userId);
            const paidAt =
              (invoice.status_transitions.paid_at ?? event.created) * 1000;
            await adminDb.runTransaction(async (tx) => {
              const previous = (await tx.get(ref)).get("adsFirstPayment");
              if (previous && previous.at <= paidAt) return;
              tx.set(
                ref,
                {
                  adsFirstPayment: {
                    id: receiptId("paid", subId),
                    at: paidAt,
                    value: invoice.amount_paid / 100,
                    visitor: sub.metadata.visitor || "",
                  },
                },
                { merge: true },
              );
            });
          }
        }
      }
    }
    if (event.livemode && event.type === "charge.refunded")
      await reconcileCharge(stripe, event.data.object);
    if (
      event.livemode &&
      (event.type === "charge.dispute.created" ||
        event.type === "charge.dispute.closed" ||
        event.type === "charge.dispute.updated")
    ) {
      const charge = event.data.object.charge;
      await reconcileCharge(
        stripe,
        typeof charge === "string"
          ? await stripe.charges.retrieve(charge)
          : charge,
      );
    }
    let id: string | undefined;
    if (
      event.type === "checkout.session.completed" ||
      event.type === "checkout.session.async_payment_succeeded"
    ) {
      const s = event.data.object.subscription;
      if (typeof s === "string") id = s;
    }
    if (
      event.type === "customer.subscription.created" ||
      event.type === "customer.subscription.updated" ||
      event.type === "customer.subscription.deleted"
    )
      id = event.data.object.id;
    if (id) {
      const sub = await stripe.subscriptions.retrieve(id);
      const uid = sub.metadata.userId;
      if (uid) {
        const item = sub.items.data[0];
        const legacy = sub as typeof sub & {
          current_period_end?: number;
          current_period_start?: number;
        };
        const date = (sec?: number | null) =>
          sec ? new Date(sec * 1000) : null;
        const ref = adminDb.collection("userSubscriptions").doc(uid);
        await adminDb.runTransaction(async (tx) => {
          const prev = await tx.get(ref);
          if (
            prev.get("stripeSubscriptionId") !== id &&
            prev.get("subscriptionCreated") > sub.created
          )
            return;
          if (
            prev.get("stripeSubscriptionId") &&
            prev.get("stripeSubscriptionId") !== id &&
            sub.status === "canceled"
          )
            return;
          tx.set(
            ref,
            {
              userId: uid,
              stripeCustomerId:
                typeof sub.customer === "string"
                  ? sub.customer
                  : sub.customer.id,
              stripeSubscriptionId: id,
              ...(event.type === "checkout.session.completed" &&
              event.livemode &&
              event.data.object.mode === "subscription" &&
              sub.trial_start &&
              sub.metadata.adsAcquisition === "v1" &&
              !prev.get("adsTrial")
                ? {
                    adsTrial: {
                      id: receiptId("trial", sub.id),
                      at: sub.trial_start * 1000,
                      value: 0,
                      visitor: sub.metadata.visitor || "",
                    },
                  }
                : {}),
              subscriptionCreated: sub.created,
              status: sub.status,
              planType:
                item?.price.recurring?.interval === "year"
                  ? "yearly"
                  : "monthly",
              currentPeriodStart: date(
                item?.current_period_start ?? legacy.current_period_start,
              ),
              currentPeriodEnd: date(
                item?.current_period_end ?? legacy.current_period_end,
              ),
              trialStart: date(sub.trial_start),
              trialEnd: date(sub.trial_end),
              cancelAtPeriodEnd: sub.cancel_at_period_end,
              updatedAt: new Date(),
            },
            { merge: true },
          );
        });
      }
    }
    return NextResponse.json({ received: true });
  } catch {
    return new Response("Please retry delivery", { status: 500 });
  }
}
