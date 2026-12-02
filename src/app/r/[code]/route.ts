import { NextRequest, NextResponse } from "next/server";
import { partners, validCode } from "@/lib/closingCircle";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params;
  const previous = req.cookies.get("amt_circle")?.value;
  const eligible = validCode(code) && (await partners.doc(code).get()).exists;
  const url = new URL(eligible ? "/signup" : "/partners", req.url);
  if (!eligible) url.searchParams.set("link", "unknown");
  const response = NextResponse.redirect(url, 307);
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
