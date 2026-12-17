import "server-only";
import { createHash } from "node:crypto";
import { ownershipNotice } from "./company";
import { site, type Contact, type Kind, type Preview } from "./outreach";

export class InviteError extends Error {}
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
  const link =
    site + (circle ? "/r/" : "/signup?plan=monthly#promo=") + offer.code;
  const share = circle
    ? "Want to see what you’ll keep after a split, fees and taxes? Try Agent Money Tracker with my link. Eligible new subscribers get 60 days free with a card. I may earn a commission if you subscribe.\n" +
      link
    : "";
  const subject = circle
    ? "Your Closing Circle link is ready"
    : offer.percent + "% off your first Agent Money Tracker payment";
  const unsubscribe = site + "/api/outreach/unsubscribe?key=" + contact.token;
  const claim = site + "/partners#join";
  const introduction = [
    "Hi " + contact.name.split(/\s+/)[0] + ",",
    contact.intro,
  ].filter(Boolean);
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
  const address = process.env.OUTREACH_POSTAL_ADDRESS?.trim() || "";
  const text = [
    ...introduction,
    explanation,
    instructions,
    circle
      ? share
      : "Open your offer and confirm the discount at Stripe Checkout\n" + link,
    terms,
    "David\nAgent Money Tracker",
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
    "<p>David<br>Agent Money Tracker</p><small>" +
      escape(ownershipNotice) +
      "<br>" +
      escape(address) +
      '<br><a href="' +
      unsubscribe +
      '">Unsubscribe from invitations</a></small></div>',
  ].join("");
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
  const digest = hash(JSON.stringify(payload));
  const preview: Preview = { subject, text, html, link, share, digest };
  return { payload, preview };
}

export async function deliver({
  payload,
  preview,
}: ReturnType<typeof invitation>) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + process.env.RESEND_API_KEY,
      "Content-Type": "application/json",
      "Idempotency-Key": "amt-invite-" + preview.digest,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(12000),
  });
  const result = await response.json();
  if (!response.ok || typeof result.id !== "string" || !result.id)
    throw new InviteError(
      "Resend did not confirm the email. Check the sender and Resend activity before retrying.",
    );
  return result.id as string;
}
