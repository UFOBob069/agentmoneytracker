import { NextResponse } from "next/server";
export function middleware() {
  const response = NextResponse.next();
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}
export const config = {
  matcher: [
    "/admin/:path*",
    "/dashboard/:path*",
    "/deals/:path*",
    "/expenses/:path*",
    "/mileage/:path*",
    "/settings/:path*",
    "/signin",
    "/signup",
    "/welcome",
    "/subscription-required",
    "/checkout/:path*",
  ],
};
