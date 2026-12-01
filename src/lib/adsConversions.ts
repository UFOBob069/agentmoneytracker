const destinations = {
  adsTrial: "AW-17522906777/spElCNyC1MIdEJmtyaNB",
  adsFirstPayment: "AW-17522906777/YAr-CIyD2MIdEJmtyaNB",
} as const;

type Receipt = { id: string; at: number; value: number; visitor: string };
const queued = new Set<string>();
const attributionWindow = 90 * 86400000;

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
    if (queued.has(key)) continue;
    try {
      if (localStorage.getItem(key)) continue;
      if (
        receipt.visitor &&
        receipt.visitor !== localStorage.getItem("amt.visitor")
      )
        continue;
    } catch {
      // Google uses the transaction ID to deduplicate when browser storage is unavailable.
    }
    queued.add(key);
    const send = () => {
      window.gtag("event", "conversion", {
        send_to: destination,
        transaction_id: receipt.id,
        value: receipt.value,
        currency: "USD",
        event_callback: () => {
          try {
            localStorage.setItem(key, "1");
          } catch {
            /* Storage is optional. */
          }
        },
      });
    };
    if (typeof window.gtag === "function") send();
    else window.addEventListener("amt-analytics-ready", send, { once: true });
  }
}
