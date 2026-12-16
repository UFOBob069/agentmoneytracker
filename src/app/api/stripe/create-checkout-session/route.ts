import { NextRequest, NextResponse } from "next/server";
import { checkoutReferral } from "@/lib/closingCircle";
import { ownershipNotice } from "@/lib/company";
import { createHash, randomUUID } from "node:crypto";
import { adminDb } from "../../../../lib/firebaseAdmin";
import { stripe, STRIPE_CONFIG } from "../../../../lib/stripe";
import { billingIdentity } from "../../../../lib/billingIdentity";
import { ownsBillingCustomer } from "../../../../lib/billingCustomer";
import { billingOrigin, returnPath } from "../../../../lib/offer";
function checkoutResponse(session: { id: string; url: string | null; livemode?: boolean; metadata?: Record<string, string> | null }) {
  const checkoutEventId = session.livemode && session.metadata?.adsAcquisition === "v1"
    ? createHash("sha256").update("amt-checkout:" + session.id).digest("hex").slice(0, 32)
    : undefined;
  return NextResponse.json({ url: session.url, checkoutEventId });
}
export async function POST(request: NextRequest) {
  const identity = await billingIdentity(request);
  if (!identity)
    return NextResponse.json(
      { error: "Please sign in again." },
      { status: 401 },
    );
  const { planType, next, visitor, promotionCode, expectBonus } =
    await request.json();
  if (!["monthly", "yearly"].includes(planType))
    return NextResponse.json(
      { error: "Choose a billing cycle." },
      { status: 400 },
    );
  if (!stripe)
    return NextResponse.json(
      { error: "Checkout is temporarily unavailable." },
      { status: 503 },
    );
  const client = stripe,
    uid = identity.uid,
    ref = adminDb.collection("userSubscriptions").doc(uid);
  const stateRef = adminDb.collection("billingCheckoutState").doc(uid);
  const owner = randomUUID();
  const origin = billingOrigin(
    request.nextUrl.origin,
    request.headers.get("origin"),
  );
  const destination = returnPath(next);
  try {
    const state = await adminDb.runTransaction(async (tx) => {
      const [sub, lock] = await Promise.all([tx.get(ref), tx.get(stateRef)]);
      if (["active", "trialing"].includes(sub.get("status")))
        throw Error("already_active");
      if ((lock.get("busyUntil") ?? 0) > Date.now()) throw Error("busy");
      tx.set(
        stateRef,
        { owner, busyUntil: Date.now() + 90000 },
        { merge: true },
      );
      return {
        customer: sub.get("stripeCustomerId") as string | undefined,
        session: lock.get("session") as string | undefined,
      };
    });
    let customer = state.customer;
    if (customer && !(await ownsBillingCustomer(client, customer, uid)))
      throw Error("Customer mapping needs review");
    if (!customer) {
      customer = (
        await client.customers.create(
          { email: identity.email, metadata: { userId: uid } },
          { idempotencyKey: "amt-customer-" + uid },
        )
      ).id;
      await ref.set(
        { userId: uid, stripeCustomerId: customer },
        { merge: true },
      );
    }
    const subscriptions = await client.subscriptions.list({
      customer,
      status: "all",
      limit: 100,
    });
    if (
      subscriptions.data.some((s) =>
        ["active", "trialing", "past_due", "unpaid"].includes(s.status),
      )
    )
      throw Error("existing_subscription");
    const price =
      planType === "yearly"
        ? STRIPE_CONFIG.YEARLY_PRICE_ID
        : STRIPE_CONFIG.MONTHLY_PRICE_ID;
    const referral = await checkoutReferral(
      uid,
      identity.email || "",
      request.cookies.get("amt_circle")?.value,
      subscriptions.data.length === 0,
      /^(sk|rk)_live_/.test(process.env.STRIPE_SECRET_KEY || ""),
    );
    if (expectBonus && !referral.bonus)
      return NextResponse.json({ bonusUnavailable: true }, { status: 409 });
    const trialDays = referral.bonus ? 60 : 30;
    let promotionId = "";
    if (promotionCode) {
      const code = typeof promotionCode === "string" ? promotionCode : "";
      const promo = /^AMT[A-F0-9]{14}$/.test(code)
        ? (await client.promotionCodes.list({code, active:true, limit:1})).data[0]
        : null;
      if (!promo || promo.metadata?.amtInvite !== code || promo.times_redeemed ||
        (promo.expires_at && promo.expires_at * 1000 <= Date.now()))
        return NextResponse.json({error:"This offer is unavailable. Check the code or remove it to continue at regular pricing."}, { status:400 });
      promotionId = promo.id;
    }
    const metadata = {
      partnerCode: referral.code,
      trialDays: String(trialDays),
      userId: uid,
      // Existing subscribers and non-production checkouts are not new acquisitions.
      adsAcquisition:
        subscriptions.data.length === 0 &&
        [
          "https://www.agentmoneytracker.com",
          "https://agentmoneytracker.com",
        ].includes(origin)
          ? "v1"
          : "",
      planType,
      visitor:
        typeof visitor === "string" && /^[a-f0-9-]{36}$/.test(visitor)
          ? visitor
          : "",
    };
    const success =
      origin + "/checkout/complete?next=" + encodeURIComponent(destination);
    if (state.session) {
      const old = await client.checkout.sessions.retrieve(state.session);
      if (
        old.status === "open" &&
        old.metadata?.planType === planType &&
        (old.metadata?.adsAcquisition || "") === metadata.adsAcquisition &&
        (old.metadata?.partnerCode || "") === referral.code &&
        (old.metadata?.trialDays || "30") === String(trialDays) &&
        old.success_url === success &&
        old.url &&
        !old.metadata?.couponCode &&
        (old.metadata?.promotionId || "") === promotionId
      )
        return checkoutResponse(old);
      if (old.status === "open") await client.checkout.sessions.expire(old.id);
    }
    const session = await client.checkout.sessions.create(
      {
        customer,
        mode: "subscription",
        custom_text: { submit: { message: ownershipNotice } },
        payment_method_collection: "always",
        line_items: [{ price, quantity: 1 }],
        success_url: success,
        cancel_url:
          origin +
          "/signup?canceled=1&plan=" +
          planType +
          "&next=" +
          encodeURIComponent(destination) + (promotionId ? "#promo=" + promotionCode : ""),
        ...(promotionId
          ? { discounts: [{ promotion_code: promotionId }] }
          : { allow_promotion_codes: true }),
        subscription_data: { trial_period_days: trialDays, metadata },
        metadata: { ...metadata, promotionId },
      },
      { idempotencyKey: owner },
    );
    await stateRef.set({ session: session.id }, { merge: true });
    return checkoutResponse(session);
  } catch (err) {
    const kind = err instanceof Error ? err.message : "";
    if (kind === "already_active")
      return NextResponse.json({ url: origin + destination });
    if (kind === "existing_subscription")
      return NextResponse.json({ url: origin + "/settings#billing" });
    return NextResponse.json(
      {
        error:
          kind === "busy"
            ? "Checkout is already opening. Try again in a moment."
            : "Could not open checkout. Please retry or contact support.",
      },
      { status: kind === "busy" ? 409 : 503 },
    );
  } finally {
    await adminDb
      .runTransaction(async (tx) => {
        const lock = await tx.get(stateRef);
        if (lock.get("owner") === owner) tx.update(stateRef, { busyUntil: 0 });
      })
      .catch(() => {});
  }
}
