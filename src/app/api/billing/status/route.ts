import { billingIdentity } from "../../../../lib/billingIdentity";
import { adminDb } from "../../../../lib/firebaseAdmin";
export async function GET(request: Request) {
  const identity = await billingIdentity(request);
  if (!identity)
    return Response.json({ error: "Sign in again." }, { status: 401 });
  try {
    const data = (
      await adminDb.collection("userSubscriptions").doc(identity.uid).get()
    ).data();
    const serialize = (v: unknown) =>
      v &&
      typeof v === "object" &&
      "toDate" in v &&
      typeof v.toDate === "function"
        ? v.toDate().toISOString()
        : v;
    return Response.json(
      data
        ? {
            status: data.status,
            planType: data.planType,
            stripeCustomerId: data.stripeCustomerId,
            currentPeriodEnd: serialize(data.currentPeriodEnd),
            trialEnd: serialize(data.trialEnd),
          }
        : null,
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch {
    return Response.json({ error: "Billing unavailable." }, { status: 503 });
  }
}
