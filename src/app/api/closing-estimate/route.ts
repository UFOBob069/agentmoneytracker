import { NextRequest, NextResponse } from "next/server";
import { parseEstimate } from "../../../lib/closingEstimate";
import { billingIdentity } from "../../../lib/billingIdentity";
import { adminDb } from "../../../lib/firebaseAdmin";
import type { PendingDeal } from "../../../components/Pipeline";

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (
    origin &&
    (!URL.canParse(origin) ||
      new URL(origin).host !== request.headers.get("host"))
  ) {
    return new Response("Please save the estimate from the calculator.", {
      status: 403,
    });
  }
  const values = parseEstimate(Object.fromEntries(await request.formData()));
  if (!values)
    return new Response("Check the numbers in your estimate and try again.", {
      status: 400,
    });

  const id = crypto.randomUUID();
  const next = "/deals?estimate=" + id;
  const response = new NextResponse(null, {
    status: 303,
    headers: {
      Location: "/signup?next=" + encodeURIComponent(next),
      "Cache-Control": "no-store",
    },
  });
  // Only the random ID travels through sign-in and Stripe. The figures stay on this browser.
  response.cookies.set("amt-estimate-" + id, JSON.stringify(values), {
    path: "/api/closing-estimate",
    httpOnly: true,
    sameSite: "lax",
    secure: request.nextUrl.protocol === "https:",
    maxAge: 7 * 86400,
  });
  return response;
}

export async function PUT(request: NextRequest) {
  const identity = await billingIdentity(request);
  if (!identity) return new Response(null, { status: 401 });
  const { id, day } = await request.json();
  if (
    typeof id !== "string" ||
    !/^[0-9a-f-]{36}$/.test(id) ||
    typeof day !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(day)
  ) {
    return new Response(null, { status: 400 });
  }
  const key = "amt-estimate-" + id;
  const raw = request.cookies.get(key)?.value;
  let estimate = null;
  if (raw) {
    try {
      estimate = parseEstimate(JSON.parse(raw));
    } catch {
      return new Response(null, { status: 400 });
    }
  }
  const draft = estimate && {
    address: "",
    closeDate: day,
    totalDealAmount: estimate.price,
    commissionPercent: estimate.commission,
    estimate,
  };
  const profile = adminDb.collection("userProfiles").doc(identity.uid);
  const sub = adminDb.collection("userSubscriptions").doc(identity.uid);
  const result = await adminDb.runTransaction(async (tx) => {
    const subscription = await tx.get(sub);
    if (!["active", "trialing"].includes(subscription.get("status")))
      return { status: 403, row: null };
    const existing = (await tx.get(profile)).get("pipeline." + id) as
      PendingDeal | undefined;
    if (existing) return { status: 200, row: existing };
    if (!draft) return { status: 404, row: null };
    tx.set(
      profile,
      { userId: identity.uid, pipeline: { [id]: draft } },
      { merge: true },
    );
    return { status: 200, row: draft };
  });
  const response = NextResponse.json(result.row, {
    status: result.status,
    headers: { "Cache-Control": "no-store" },
  });
  if (result.row && raw)
    response.cookies.set(key, "", { path: "/api/closing-estimate", maxAge: 0 });
  return response;
}
