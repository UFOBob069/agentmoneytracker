import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { adminDb } from "./firebaseAdmin";

const circle = adminDb.collection("privatePrograms").doc("closingCircle");
export const partners = circle.collection("partners");
const emails = circle.collection("emails");
const owners = circle.collection("owners");
const referrals = circle.collection("referrals");
export const invoices = circle.collection("invoices");
export const payments = circle.collection("payouts");
export const validCode = (code?: string | null) =>
  !!code && /^[a-f0-9]{16}$/.test(code);
export const normalEmail = (email: string) => email.trim().toLowerCase();
export function isOperator(user: {email?: string; email_verified?: boolean} | null) {
  return !!user?.email_verified && !!user.email &&
    normalEmail(user.email) === normalEmail(process.env.CIRCLE_OPERATOR_EMAIL || "david.eagan@gmail.com");
}
const emailKey = (email: string) =>
  createHash("sha256").update(normalEmail(email)).digest("hex");

export async function enroll(email: string, uid?: string) {
  const key = emails.doc(emailKey(email));
  const newCode = randomBytes(8).toString("hex");
  return adminDb.runTransaction(async (tx) => {
    const owner = uid ? await tx.get(owners.doc(uid)) : null;
    if (owner?.exists) return String(owner.get("code"));
    const known = await tx.get(key);
    const code: string = known.get("code") || newCode;
    const partner = partners.doc(code);
    const record = await tx.get(partner);
    if (!known.exists) {
      tx.create(key, { code });
      tx.create(partner, {
        email: normalEmail(email),
        uid: uid || null,
        createdAt: new Date(),
        invited: !uid,
      });
    } else if (uid) {
      if (record.get("uid") && record.get("uid") !== uid)
        throw Error("This link is already claimed.");
      tx.update(partner, { uid });
    }
    if (uid) tx.create(owners.doc(uid), { code });
    return code;
  });
}
export async function ownedCode(uid: string) {
  return (await owners.doc(uid).get()).get("code") as string | undefined;
}
export async function checkoutReferral(
  uid: string,
  email: string,
  candidate: string | undefined,
  firstSubscription: boolean,
  live: boolean,
) {
  const ref = referrals.doc((live ? "live-" : "test-") + uid);
  return adminDb.runTransaction(async (tx) => {
    const prior = await tx.get(ref);
    if (prior.exists)
      return { code: String(prior.get("code")), bonus: firstSubscription };
    if (!firstSubscription || !validCode(candidate))
      return { code: "", bonus: false };
    const partner = await tx.get(partners.doc(candidate!));
    if (!partner.exists) return { code: "", bonus: false };
    if (
      partner.get("uid") === uid ||
      partner.get("email") === normalEmail(email)
    )
      return { code: "", bonus: !!partner.get("invited") };
    tx.create(ref, { code: candidate, createdAt: new Date() });
    return { code: candidate!, bonus: true };
  });
}
