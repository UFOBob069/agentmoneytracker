export const plans = {
  monthly: { label: "Monthly", price: "$4.97", period: "month" },
  yearly: { label: "Annual", price: "$49.99", period: "year" },
} as const;
export type Plan = keyof typeof plans;
export function returnPath(value: string | null) {
  if (
    typeof value !== "string" ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\")
  )
    return "/dashboard";
  const allowed = [
    "/admin",
    "/dashboard",
    "/deals",
    "/expenses",
    "/mileage",
    "/settings",
    "/signup",
    "/welcome",
  ];
  const url = new URL(value, "https://www.agentmoneytracker.com");
  return url.origin === "https://www.agentmoneytracker.com" &&
    allowed.includes(url.pathname)
    ? url.pathname + url.search + url.hash
    : "/dashboard";
}
export function track(name: string, fields: Record<string, unknown> = {}) {
  let visitor: string | null = null;
  try { visitor = localStorage.getItem("amt.visitor"); } catch { /* Storage can be blocked. */ }
  try {
    window.gtag?.("event", name, {
      send_to: "G-XKP9S9CNKJ",
      ...(visitor ? { visitor_id: visitor } : {}),
      ...fields,
    });
  } catch {
    /* Analytics is optional. */
  }
}

// Next.js can normalize a loopback IP to localhost. Firebase sign-in is origin-scoped.
export function billingOrigin(
  serverOrigin: string,
  browserOrigin: string | null,
) {
  if (!browserOrigin) return serverOrigin;
  try {
    const browser = new URL(browserOrigin);
    const server = new URL(serverOrigin);
    const local = (host: string) =>
      ["localhost", "127.0.0.1", "[::1]"].includes(host);
    if (
      local(server.hostname) &&
      local(browser.hostname) &&
      server.port === browser.port &&
      server.protocol === browser.protocol
    )
      return browser.origin;
    if (
      [
        "https://agentmoneytracker.com",
        "https://www.agentmoneytracker.com",
      ].includes(browser.origin)
    )
      return browser.origin;
  } catch {
    /* Use the framework origin for requests without a valid browser origin. */
  }
  return serverOrigin;
}
