const destinations = {
  adsTrial: "AW-17522906777/spElCNyC1MIdEJmtyaNB",
  adsFirstPayment: "AW-17522906777/YAr-CIyD2MIdEJmtyaNB",
} as const;

type Receipt = { id: string; at: number; value: number; visitor: string };
const queued = new Set<string>();
const attributionWindow = 90 * 86400000;
const day = 86400000;

function alreadySent(key: string) {
  if (queued.has(key)) return true;
  try { return Boolean(localStorage.getItem(key)); }
  catch { return false; }
}

function remember(key: string) {
  try { localStorage.setItem(key, "1"); }
  catch { /* In-memory deduplication still works. */ }
}

export async function reportMetaCheckout(id: unknown, plan: "monthly" | "yearly") {
  if (!["www.agentmoneytracker.com", "agentmoneytracker.com"].includes(window.location.hostname) ||
      typeof id !== "string" || !/^[a-f0-9]{32}$/.test(id)) return;
  const key = "amt.meta.checkout." + id;
  if (alreadySent(key)) return;
  try {
    if (typeof window.fbq?.callMethod !== "function") {
      await new Promise<void>((resolve) => {
        const finish = () => {
          clearTimeout(timer);
          window.removeEventListener("amt-meta-ready", finish);
          resolve();
        };
        const timer = setTimeout(finish, 600);
        window.addEventListener("amt-meta-ready", finish, { once: true });
      });
    }
    if (typeof window.fbq?.callMethod !== "function" || alreadySent(key)) return;
    window.fbq("track", "InitiateCheckout", { content_name: plan + " subscription", currency: "USD", value: 0 }, { eventID: id });
    queued.add(key);
    remember(key);
    // Allow the browser pixel to dispatch before navigating to Stripe.
    await new Promise(resolve => setTimeout(resolve, 150));
  } catch { /* Analytics must never prevent checkout. */ }
}

function reportMeta(event: "StartTrial" | "Purchase", receipt: Receipt) {
  const key = "amt.meta." + receipt.id;
  // A browser pixel timestamps events on delivery. Avoid attributing old payments to a new visit.
  if (Date.now() - receipt.at >= day || alreadySent(key)) return;
  queued.add(key);
  const send = () => {
    if (Date.now() - receipt.at >= day) return;
    window.fbq("track", event, { currency: "USD", value: receipt.value }, { eventID: receipt.id });
    remember(key);
  };
  if (typeof window.fbq?.callMethod === "function") send();
  else window.addEventListener("amt-meta-ready", send, { once: true });
}

export function reportAdsReceipts(
  data: Record<string, unknown> | null | undefined,
) {
  if (
    !data ||
    !["www.agentmoneytracker.com", "agentmoneytracker.com"].includes(
      window.location.hostname,
    )
  )
    return;
  for (const [kind, destination] of Object.entries(destinations)) {
    const receipt = data[kind] as Receipt | undefined;
    if (
      !receipt ||
      !/^[a-f0-9]{32}$/.test(receipt.id) ||
      !Number.isFinite(receipt.at) ||
      receipt.at > Date.now() ||
      Date.now() - receipt.at > attributionWindow ||
      !Number.isFinite(receipt.value) ||
      (kind === "adsTrial" ? receipt.value !== 0 : receipt.value <= 0)
    )
      continue;
    const key = "amt.ads." + receipt.id;
    try {
      if (
        receipt.visitor &&
        receipt.visitor !== localStorage.getItem("amt.visitor")
      )
        continue;
    } catch {
      // Google uses the transaction ID to deduplicate when browser storage is unavailable.
    }
    reportMeta(kind === "adsTrial" ? "StartTrial" : "Purchase", receipt);
    if (alreadySent(key)) continue;
    queued.add(key);
    const send = () => {
      const analyticsKey = "amt.ga4." + receipt.id;
      if (Date.now() - receipt.at < day && !alreadySent(analyticsKey)) {
        queued.add(analyticsKey);
        window.gtag("event", kind === "adsTrial" ? "trial_started" : "purchase", {
          send_to: "G-XKP9S9CNKJ",
          transaction_id: receipt.id,
          value: receipt.value,
          currency: "USD",
          event_callback: () => remember(analyticsKey),
        });
      }
      window.gtag("event", "conversion", {
        send_to: destination,
        transaction_id: receipt.id,
        value: receipt.value,
        currency: "USD",
        event_callback: () => remember(key),
      });
    };
    if (typeof window.gtag === "function") send();
    else window.addEventListener("amt-analytics-ready", send, { once: true });
  }
}
