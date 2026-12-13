import { NextRequest, NextResponse } from "next/server";
import { estimateClosing, parseEstimate } from "../../../lib/closingEstimate";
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
      Location: "/signup?free=1&next=" + encodeURIComponent(next),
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
  const { id, day } = await request.json().catch(() => null) ?? {};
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
    const paid = ["active", "trialing"].includes(subscription.get("status"));
    const snapshot = await tx.get(profile);
    const existing = snapshot.get("pipeline." + id) as PendingDeal | undefined;
    if (snapshot.get("freeClosingId") === id && !existing) {
      // A second tab may still have the import cookie after a closing was recorded.
      return { status: 409, row: null };
    }
    if (existing && (paid || snapshot.get("freeClosingId") === id))
      return { status: 200, row: existing };
    if (!draft) return { status: 404, row: null };
    if (!paid) {
      // The profile read serializes competing saves from different tabs.
      if (snapshot.get("freeClosingId") || Object.keys(snapshot.get("pipeline") ?? {}).length)
        return { status: 409, row: null };
      const recorded = await tx.get(adminDb.collection("deals").where("userId", "==", identity.uid).limit(1));
      if (!recorded.empty) return { status: 409, row: null };
    }
    tx.set(
      profile,
      { userId: identity.uid, pipeline: { [id]: draft }, ...(!paid && { freeClosingId: id }) },
      { merge: true },
    );
    return { status: 200, row: draft, created: true };
  });
  const response = NextResponse.json(result.row, {
    status: result.status,
    headers: { "Cache-Control": "no-store" },
  });
  if (result.created) response.headers.set("X-Closing-Created", "1");
  if (result.row && raw)
    response.cookies.set(key, "", { path: "/api/closing-estimate", maxAge: 0 });
  return response;
}

function privateJson(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export async function GET(request: NextRequest) {
  const identity = await billingIdentity(request);
  if (!identity) return privateJson(null, 401);
  const profile = await adminDb.collection("userProfiles").doc(identity.uid).get();
  const id = profile.get("freeClosingId");
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/.test(id)) return privateJson(null);
  const pending = profile.get("pipeline." + id);
  if (pending && parseEstimate(pending.estimate)) return privateJson({ ...pending, id, closed: false });
  const deal = await adminDb.collection("deals").doc(id).get();
  if (!deal.exists || deal.get("userId") !== identity.uid || !parseEstimate(deal.get("estimate"))) return privateJson(null);
  return privateJson({
    id, closed: true, address: deal.get("address"), closeDate: deal.get("closeDate"),
    estimate: deal.get("estimate"),
  });
}

export async function PATCH(request: NextRequest) {
  const identity = await billingIdentity(request);
  if (!identity) return privateJson(null, 401);
  const body = await request.json().catch(() => null);
  const estimate = parseEstimate(body?.estimate);
  const { id, closeDate, address, closed } = body ?? {};
  if (!estimate || typeof id !== "string" || !/^[0-9a-f-]{36}$/.test(id) ||
      typeof address !== "string" || address.length > 250 || typeof closed !== "boolean" ||
      typeof closeDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(closeDate) ||
      !Number.isFinite(Date.parse(closeDate)) || new Date(closeDate).toISOString().slice(0, 10) !== closeDate)
    return privateJson(null, 400);

  const uid = identity.uid;
  const profile = adminDb.collection("userProfiles").doc(uid);
  const deal = adminDb.collection("deals").doc(id);
  const row = { estimate, address: address.trim(), closeDate };
  const saved = await adminDb.runTransaction(async tx => {
    const user = await tx.get(profile);
    const subscription = await tx.get(adminDb.collection("userSubscriptions").doc(uid));
    if (user.get("freeClosingId") !== id || ["active", "trialing"].includes(subscription.get("status"))) return false;
    const existing = await tx.get(deal);
    if (existing.exists) {
      if (existing.get("userId") !== uid || !existing.get("estimate") || !closed) return false;
    } else if (!user.get("pipeline." + id)) return false;

    if (!closed) {
      tx.set(profile, { pipeline: { [id]: {
        ...row, totalDealAmount: estimate.price, commissionPercent: estimate.commission,
      } } }, { merge: true });
    } else {
      const { gross, brokerage, before, taxes, takeHome } = estimateClosing(estimate);
      tx.set(deal, {
        ...row, userId: uid, totalDealAmount: Number(estimate.price),
        commissionPercent: Number(estimate.commission), transactionFee: Number(estimate.fees),
        agentCommission: gross, companySplit: brokerage, royaltyUsed: 0, referralFee: 0,
        grossIncome: before, estimatedTaxes: taxes, netIncome: takeHome,
        createdAt: existing.get("createdAt") ?? new Date(),
      }, { merge: true });
      if (!existing.exists) {
        const pipeline = user.get("pipeline");
        delete pipeline[id];
        tx.update(profile, { pipeline });
      }
    }
    return true;
  });
  return saved ? privateJson({ id, ...row, closed }) : privateJson(null, 409);
}
