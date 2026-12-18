import "server-only";
import { createHash } from "node:crypto";
import { ownershipNotice } from "./company";
import { brandedEmail } from "./emailLayout";
import { site, type Contact, type Kind, type Preview } from "./outreach";

export class InviteError extends Error {}
export class MailRejected extends InviteError {}

// Only return fixed diagnostics. Resend error bodies can contain recipient data.
function rejection(status: number, name: unknown, message: unknown) {
  const detail = typeof message === "string" ? message : "";
  const prefix = "Resend rejected this request (HTTP " + status + "). ";
  if (/domain.*not verified|verify (your|a) domain/i.test(detail))
    return (
      prefix +
      "Verify the exact From domain in the Resend team that owns the API key."
    );
  if (
    status === 401 ||
    /api key|access token/i.test(detail) ||
    [
      "restricted_api_key",
      "invalid_permission",
      "suspended_api_key",
      "missing_api_key",
    ].includes(String(name))
  )
    return (
      prefix +
      "Check RESEND_API_KEY and its permission to send from this domain."
    );
  if (status === 429)
    return prefix + "Check sending limits and remaining quota in Resend.";
  if (/from.*(field|address)|sender/i.test(detail))
    return (
      prefix +
      "Check RESEND_FROM. Use a display name followed by an email in angle brackets."
    );
  if (status === 403)
    return (
      prefix + "Check the sender domain and API key permissions in Resend."
    );
  return prefix + "Check the request in Resend Logs for the invalid field.";
}

function displaySender(value: string | undefined) {
  if (!value) return "Not configured";
  // Never return arbitrary configuration strings to the browser.
  return /^(?:[^<>\r\n@]{1,100}\s*<[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+>|[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+)$/.test(
    value,
  )
    ? value
    : "Invalid sender format";
}
export const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export const missingMail = () =>
  ["RESEND_API_KEY", "RESEND_FROM", "OUTREACH_POSTAL_ADDRESS"].filter(
    (k) => !process.env[k]?.trim(),
  );

export function invitation(contact: Contact & { token: string }, kind: Kind) {
  const offer = contact[kind];
  if (!offer || (kind === "promo" && !offer.stripeId))
    throw new InviteError("Prepare this offer first.");
  const circle = kind === "circle";
  const recruiting = kind === "recruit" || kind === "followup";
  const link = recruiting
    ? site +
      "/my-commission?utm_source=crm&utm_medium=email&utm_campaign=agent_outreach&utm_content=" +
      kind
    : kind === "note"
      ? ""
      : site + (circle ? "/r/" : "/signup?plan=monthly#promo=") + offer.code;
  const share = circle
    ? "Want to see what you’ll keep after a split, fees and taxes? Try Agent Money Tracker with my link. Eligible new subscribers get 60 days free with a card. I may earn a commission if you subscribe.\n" +
      link
    : "";
  const subject =
    offer.draft?.subject ??
    (circle
      ? "Your Closing Circle link is ready"
      : offer.percent + "% off your first Agent Money Tracker payment");
  const body =
    kind === "recruit"
      ? [contact.intro, offer.draft?.body].filter(Boolean).join("\n\n")
      : (offer.draft?.body ?? contact.intro);
  const unsubscribe = site + "/api/outreach/unsubscribe?key=" + contact.token;
  const claim = site + "/partners#join";
  const introduction = [
    "Hi " + contact.name.split(/\s+/)[0] + ",",
    body,
  ].filter(Boolean);
  const address = process.env.OUTREACH_POSTAL_ADDRESS?.trim() || "";
  // Keep both historical formats byte-identical while a send is outstanding.
  const legacy = () => {
    const explanation = circle
      ? "I’ve set up your personal Closing Circle link. You can share it today, even without a subscription. You’ll earn 30% of eligible payments for as long as each referred agent subscribes. There’s no referral limit."
      : "Try a recent closing in Agent Money Tracker to see what’s yours after your brokerage split, fees and tax set-aside.";
    const instructions = circle
      ? "Copy this message to share with an agent"
      : "Use " +
        offer.code +
        " for " +
        offer.percent +
        "% off your first payment on a monthly or annual plan. This single-use code expires " +
        new Date(offer.expires!).toUTCString() +
        ".";
    const terms = circle
      ? "To claim your link and see your earnings, sign in with this email and verify it at " +
        claim
      : "A card is required for the trial. After your first discounted payment, your plan renews at the regular price unless you cancel in Settings.";
    // Preserve the exact payload of attempts started before the new signature.
    const signature = !contact[kind]?.delivery?.template
      ? "David\nAgent Money Tracker"
      : "David\nFounder, Agent Money Tracker";
    const text = [
      ...introduction,
      explanation,
      instructions,
      circle
        ? share
        : "Open your offer and confirm the discount at Stripe Checkout\n" +
          link,
      terms,
      signature,
      ownershipNotice,
      address,
      "Unsubscribe from invitations\n" + unsubscribe,
    ]
      .filter(Boolean)
      .join("\n\n");
    const action = circle
      ? "mailto:?subject=Try%20Agent%20Money%20Tracker&body=" +
        encodeURIComponent(share)
      : link;
    const escape = (value: string) =>
      value
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("\n", "<br>");
    const html = [
      '<div style="font:16px/1.55 Arial,sans-serif;color:#153f31;max-width:540px;margin:auto;overflow-wrap:anywhere">',
      '<div style="background:#153f31;color:white;padding:16px;border-radius:12px;font-weight:bold">Agent Money Tracker</div>',
      ...[...introduction, explanation].map(
        (value) => "<p>" + escape(value) + "</p>",
      ),
      '<div style="background:#edf6e9;border-radius:12px;padding:16px"><strong>' +
        escape(instructions) +
        "</strong>",
      circle
        ? "<p>" +
          escape(share.slice(0, -link.length)) +
          '<a href="' +
          escape(link) +
          '">' +
          escape(link) +
          "</a></p>"
        : "",
      '<p><a style="display:inline-block;border-radius:10px;background:#ffcf54;color:#153f31;padding:12px 16px;text-decoration:none;font-weight:bold" href="' +
        escape(action) +
        '">' +
        (circle ? "Share by email" : "Open my offer") +
        "</a></p></div>",
      "<p>" +
        escape(terms).replace(
          claim,
          '<a href="' + claim + '">Closing Circle</a>',
        ) +
        "</p>",
      "<p>" +
        escape(signature) +
        "</p><small>" +
        escape(ownershipNotice) +
        "<br>" +
        escape(address) +
        '<br><a href="' +
        unsubscribe +
        '">Unsubscribe from invitations</a></small></div>',
    ].join("");
    return { html, text };
  };
  const { html, text } =
    offer.delivery && offer.delivery.template !== "branded"
      ? legacy()
      : brandedEmail({
          kind,
          subject,
          body,
          greeting: introduction[0],
          link,
          share,
          claim,
          unsubscribe,
          address,
          percent: offer.percent,
          expires: offer.expires,
          code: offer.code,
        });
  const payload = {
    from: process.env.RESEND_FROM,
    to: [contact.email],
    reply_to: process.env.RESEND_REPLY_TO || "support@agentmoneytracker.com",
    subject,
    text,
    html,
    headers: {
      "List-Unsubscribe": "<" + unsubscribe + ">",
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  };
  // A deliberately prepared follow-up has its own key. Retries reuse it.
  const digest = hash((offer.edition || "") + JSON.stringify(payload));
  const preview: Preview = {
    body,
    from: displaySender(payload.from),
    replyTo: displaySender(payload.reply_to),
    subject,
    text,
    html,
    link,
    share,
    digest,
  };
  return { payload, preview };
}

export async function deliver({
  payload,
  preview,
}: ReturnType<typeof invitation>) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + process.env.RESEND_API_KEY?.trim(),
      "Content-Type": "application/json",
      "Idempotency-Key": "amt-invite-" + preview.digest,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(12000),
  });
  const result = await response.json();
  if (
    [400, 401, 403, 422, 429].includes(response.status) &&
    typeof result?.name === "string"
  )
    throw new MailRejected(
      rejection(response.status, result.name, result.message),
    );
  if (!response.ok || typeof result?.id !== "string" || !result.id)
    throw new InviteError(
      "Resend did not confirm the email. Check the sender and Resend activity before retrying.",
    );
  return result.id as string;
}
