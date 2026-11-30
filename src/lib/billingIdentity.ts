import "server-only";
import { getAuth } from "firebase-admin/auth";
import "./firebaseAdmin";
export async function billingIdentity(request: Request) {
  const token = request.headers
    .get("authorization")
    ?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return null;
  try {
    return await getAuth().verifyIdToken(token);
  } catch {
    return null;
  }
}
