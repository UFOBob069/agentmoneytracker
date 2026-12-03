import { NextRequest, NextResponse } from "next/server";
import { partners, validCode } from "@/lib/closingCircle";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params;
  const previous = req.cookies.get("amt_circle")?.value;
  const eligible = validCode(code) && (await partners.doc(code).get()).exists;
  // Keep signup on the same host as the first-party referral cookie.
  const response = new NextResponse(null, {
    status: 307,
    headers: { Location: eligible ? "/signup" : "/partners?link=unknown" },
  });
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("X-Robots-Tag", "noindex");
  if (
    eligible &&
    !(validCode(previous) && (await partners.doc(previous!).get()).exists)
  )
    response.cookies.set("amt_circle", code, {
      httpOnly: true,
      sameSite: "lax",
      secure: req.nextUrl.protocol === "https:",
      path: "/",
      maxAge: 90 * 86400,
    });
  return response;
}
