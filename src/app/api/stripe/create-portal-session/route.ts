import { billingOrigin } from "../../../../lib/offer";
import { NextRequest, NextResponse } from "next/server";
import { stripe } from "../../../../lib/stripe";
import { adminDb } from "../../../../lib/firebaseAdmin";
import { billingIdentity } from "../../../../lib/billingIdentity";
import { ownsBillingCustomer } from "../../../../lib/billingCustomer";
export async function POST(request: NextRequest) {
  const user = await billingIdentity(request);
  if (!user)
    return NextResponse.json(
      { error: "Please sign in again." },
      { status: 401 },
    );
  try {
    const doc = await adminDb
      .collection("userSubscriptions")
      .doc(user.uid)
      .get();
    const customer = doc.get("stripeCustomerId");
    if (!customer || !stripe)
      return NextResponse.json(
        { error: "No billing portal is available for this account." },
        { status: 404 },
      );
    if (!(await ownsBillingCustomer(stripe, customer, user.uid)))
      return NextResponse.json(
        { error: "Billing details need review. Contact support." },
        { status: 409 },
      );
    const session = await stripe.billingPortal.sessions.create({
      customer,
      return_url:
        billingOrigin(request.nextUrl.origin, request.headers.get("origin")) +
        "/settings#billing",
    });
    return NextResponse.json({ url: session.url });
  } catch {
    return NextResponse.json(
      { error: "Billing is temporarily unavailable. Please retry." },
      { status: 503 },
    );
  }
}
