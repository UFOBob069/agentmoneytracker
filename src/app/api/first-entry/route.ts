import { NextResponse } from "next/server";
import { billingIdentity } from "../../../lib/billingIdentity";
import { adminDb } from "../../../lib/firebaseAdmin";
const collections = {
  expense: "expenses",
  mileage: "mileage",
  deal: "deals",
} as const;
export async function POST(request: Request) {
  const identity = await billingIdentity(request);
  if (!identity) return new Response(null, { status: 401 });
  const { type, id } = await request.json();
  if (
    !Object.prototype.hasOwnProperty.call(collections, type) ||
    typeof id !== "string" ||
    !id ||
    id.includes("/")
  )
    return new Response(null, { status: 400 });
  const record = await adminDb
    .collection(collections[type as keyof typeof collections])
    .doc(id)
    .get();
  if (record.get("userId") !== identity.uid)
    return new Response(null, { status: 404 });
  const ref = adminDb.collection("productActivation").doc(identity.uid);
  const at = record.get("createdAt")?.toDate?.() ?? new Date();
  await adminDb.runTransaction(async (tx) => {
    const current = await tx.get(ref);
    if (!current.exists || current.get("firstAt").toMillis() > at.getTime())
      tx.set(ref, { firstAt: at, type });
  });
  return NextResponse.json({ recorded: true });
}
