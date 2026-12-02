import { NextResponse } from "next/server";
import { billingIdentity } from "@/lib/billingIdentity";
import { enroll, normalEmail, ownedCode } from "@/lib/closingCircle";
import { partnerStatement } from "@/lib/partnerStatement";
import { payments, partners, validCode } from "@/lib/closingCircle";
import { adminDb } from "@/lib/firebaseAdmin";
import { createHash } from "node:crypto";

export async function POST(request: Request) {
  const user = await billingIdentity(request);
  if (!user?.email || !user.email_verified)
    return NextResponse.json(
      { error: "Verify your email to access Closing Circle." },
      { status: 403 },
    );
  const admin =
    normalEmail(user.email) ===
    normalEmail(process.env.CIRCLE_OPERATOR_EMAIL || "david.eagan@gmail.com");
  try {
    const body = await request.json();
    if (["list", "settle"].includes(body.action)) {
      if (!admin)
        return NextResponse.json(
          { error: "Operator access required." },
          { status: 403 },
        );
      if (body.action === "list") {
        const query = partners.orderBy("__name__").limit(20);
        const page = await (
          validCode(body.after) ? query.startAfter(body.after) : query
        ).get();
        const rows = await Promise.all(
          page.docs.map(async (doc) => ({
            code: doc.id,
            email: doc.get("email"),
            claimed: !!doc.get("uid"),
            ...(await partnerStatement(doc.id)),
          })),
        );
        return NextResponse.json({
          rows,
          after: page.size === 20 ? page.docs[19].id : null,
        });
      }
      const { code, cents } = body;
      const reference =
        typeof body.reference === "string" ? body.reference.trim() : "";
      if (
        !validCode(code) ||
        !Number.isSafeInteger(cents) ||
        cents < 1 ||
        reference.length < 4 ||
        reference.length > 120
      )
        return NextResponse.json(
          { error: "Enter a valid payment reference and amount." },
          { status: 400 },
        );
      const ref = payments.doc(
        createHash("sha256").update(reference).digest("hex"),
      );
      const recorded = await adminDb.runTransaction(async (tx) => {
        const previous = await tx.get(ref);
        if (previous.exists)
          return (
            previous.get("code") === code && previous.get("cents") === cents
          );
        const partner = await tx.get(partners.doc(code));
        if (
          !partner.get("uid") ||
          (await partnerStatement(code, tx)).available < cents
        )
          return false;
        tx.create(ref, {
          code,
          cents,
          reference,
          recordedAt: new Date(),
          operator: user.uid,
        });
        return true;
      });
      return recorded
        ? NextResponse.json({ recorded })
        : NextResponse.json(
            {
              error:
                "Check the available balance, claimed account and payment reference.",
            },
            { status: 409 },
          );
    }
    if (body.action === "invite") {
      if (!admin)
        return NextResponse.json(
          { error: "Operator access required." },
          { status: 403 },
        );
      if (
        typeof body.email !== "string" ||
        body.email.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim())
      )
        return NextResponse.json(
          { error: "Enter a valid email." },
          { status: 400 },
        );
      const code = await enroll(body.email);
      return NextResponse.json({ code });
    }
    const code =
      body.action === "join"
        ? await enroll(user.email, user.uid)
        : await ownedCode(user.uid);
    return NextResponse.json({
      code,
      admin,
      statement: code ? await partnerStatement(code) : null,
    });
  } catch {
    return NextResponse.json(
      { error: "Could not load Closing Circle. Please try again." },
      { status: 503 },
    );
  }
}
