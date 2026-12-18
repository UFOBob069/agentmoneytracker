import { ownershipNotice } from "./company";
import { site, type Kind } from "./outreach";

const escape = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;")
    .replace(/\r?\n/g, "<br>");
const table =
  'role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"';
const linkStyle = "color:#116347;font-weight:bold;text-decoration:underline";
const padding = "padding:26px 34px";
const font =
  "font-family:Arial,Helvetica,sans-serif;overflow-wrap:anywhere;word-break:break-word";
const label =
  "font-size:11px;font-weight:bold;letter-spacing:1.6px;text-transform:uppercase;line-height:16px";

type Content = {
  kind: Kind;
  subject: string;
  greeting: string;
  body: string;
  percent?: number;
  code: string;
  expires?: number;
  link: string;
  share: string;
  claim: string;
  address: string;
  unsubscribe: string;
};

export function brandedEmail(m: Content) {
  const circle = m.kind === "circle";
  const recruiting = m.kind === "recruit" || m.kind === "followup";
  const note = m.kind === "note" || recruiting;
  const title = circle
    ? "Earn 30% for every agent you refer."
    : m.percent + "% off your first payment.";
  const kicker = circle ? "Closing Circle" : "Your private offer";
  const preheader = note
    ? m.body.slice(0, 120)
    : circle
      ? "Your personal link gives eligible agents 60 days free. Earn a share of every eligible payment."
      : "Use your personal code to save on Agent Money Tracker’s monthly or annual plan.";
  const intro = [m.greeting, m.body].filter(Boolean);
  const detail = circle
    ? "Share your link with another agent. You’ll earn 30% of eligible payments for as long as they subscribe. There’s no limit on referrals, and you don’t need a paid plan."
    : "See what’s left after your brokerage split, fees and taxes. Keep your closings, expenses and mileage together in one place.";
  const terms = note
    ? ""
    : circle
      ? "Sign in with this email address and verify it to claim your link and see your earnings."
      : "Use this code once on a monthly or annual plan by " +
        new Intl.DateTimeFormat("en-US", {
          timeZone: "America/Chicago",
          month: "short",
          day: "numeric",
          year: "numeric",
          hour: "numeric",
          minute: "2-digit",
          timeZoneName: "short",
        }).format(new Date(m.expires!)) +
        ". A card is required for the trial. After your first discounted payment, your plan renews at the regular price unless you cancel in Settings.";
  const cta = circle ? "Share by email" : "Get my " + m.percent + "% discount";
  const href = circle
    ? "mailto:?subject=Try%20Agent%20Money%20Tracker&body=" +
      encodeURIComponent(m.share)
    : m.link;
  const signature = "David\nFounder, Agent Money Tracker";
  const text = [
    ...intro,
    ...(recruiting ? ["Calculate my take-home\n" + m.link] : []),
    ...(note
      ? []
      : [
          title,
          detail,
          circle
            ? "Copy this message to share with an agent\n" + m.share
            : "Your code\n" + m.code + "\n\nOpen my offer\n" + m.link,
          terms + (circle ? "\n" + m.claim : ""),
        ]),
    signature,
    ownershipNotice,
    m.address,
    "Unsubscribe from invitations\n" + m.unsubscribe,
  ]
    .filter(Boolean)
    .join("\n\n");
  const hero = note
    ? ""
    : `
    <tr><td bgcolor="#103f31" style="background:#103f31">
      <table ${table}><tr>
        <td class="headline" style="${font};padding:26px 18px 26px 34px;color:white">
          <div style="${label};color:#ffe183">${kicker}</div>
          <h1 style="font-size:32px;line-height:36px;letter-spacing:-0.8px;margin:10px 0 0;color:#ffffff">${escape(title)}</h1>
        </td>
        <td width="42%" class="photo" valign="middle"><img width="252" style="width:100%;height:auto;display:block" src="${site}/email/${circle ? "closing-keys" : "sold-sign"}.jpg" alt=""></td>
      </tr></table>
    </td></tr>`;
  const offer = recruiting
    ? `
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 8px"><tr>
      <td bgcolor="#ffda56" style="border-radius:10px;border:1px solid #173b2c;mso-padding-alt:14px 22px">
        <a href="${escape(m.link)}" style="display:inline-block;padding:14px 22px;color:#123729;text-decoration:none;font:bold 16px/20px Arial,sans-serif">Calculate my take-home &rarr;</a>
      </td>
    </tr></table>`
    : note
      ? ""
      : `
    <p style="margin:0 0 20px">${escape(detail)}</p>
    <table ${table} style="background:#eff6eb;border-radius:16px;border:1px solid #d6e4d1"><tr>
      <td align="${circle ? "left" : "center"}" style="${font};padding:21px;color:#113f31">
        <div style="${label};color:#38634d">${circle ? "Ready to share" : "Your promo code"}</div>
        ${
          circle
            ? `<p style="font-size:15px;line-height:23px;margin:10px 0 8px">${escape(m.share.slice(0, -m.link.length).trim())}</p>
          <a href="${escape(m.link)}" style="${linkStyle};display:block;font-size:14px;line-height:21px;word-break:break-all">${escape(m.link)}</a>`
            : `<div style="font:bold 22px/30px monospace;letter-spacing:1px;margin-top:9px;word-break:break-all">${escape(m.code)}</div>`
        }
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:18px"><tr>
          <td bgcolor="#ffda56" align="center" style="border-radius:10px;border:1px solid #173b2c;mso-padding-alt:14px 22px"><a style="display:inline-block;padding:14px 22px;color:#123729;text-decoration:none;font:bold 16px/20px Arial,sans-serif" href="${escape(href)}">${escape(cta)} &rarr;</a></td>
        </tr></table>
      </td>
    </tr></table>
    <p style="font-size:14px;line-height:21px;color:#456255;margin:18px 0 0">${escape(terms)}${circle ? ` <a href="${escape(m.claim)}" style="${linkStyle}">Open Closing Circle</a>` : ""}</p>`;
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting"><meta name="color-scheme" content="light"><title>${escape(m.subject)}</title>
<style>
body,table,td,a{-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%}table,td{mso-table-lspace:0pt;mso-table-rspace:0pt}
@media screen and (max-width:550px){.pad{padding:20px!important}.headline{padding:20px!important}.headline h1{font-size:25px!important;line-height:29px!important}.photo{width:35%!important}.outer{padding:0!important}}
@media screen and (max-width:360px){.pad,.headline{padding:16px!important}.photo{display:none!important}.brand{font-size:17px!important}}
</style></head>
<body style="background:#f5f5ef;margin:0;padding:0">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all">${escape(preheader)}${"&nbsp;&zwnj;".repeat(32)}</div>
<table ${table} bgcolor="#f5f5ef"><tr><td align="center" class="outer" style="padding:22px 8px">
<!--[if mso]><table role="presentation" width="600" align="center"><tr><td><![endif]-->
<table ${table} bgcolor="#ffffff" style="max-width:600px;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #dce4da;table-layout:fixed">
<tr><td class="pad" style="padding:18px 34px;border-top:5px solid #ffda56">
<table ${table}><tr><td width="46"><img src="${site}/email/mark.png" width="36" height="36" style="display:block;border:0" alt=""></td>
<td class="brand" style="${font};font-size:21px;letter-spacing:-.6px;font-weight:bold;color:#103f31">Agent Money Tracker</td></tr></table></td></tr>
${hero}
<tr><td class="pad" style="${font};${padding};font-size:16px;line-height:25px;color:#183e31">
${intro.map((p) => `<p style="margin:0 0 14px">${escape(p)}</p>`).join("")}
${offer}
<p style="margin:24px 0 0;font-size:15px;line-height:22px;color:#173c2f">${escape(signature)}</p>
</td></tr>
<tr><td class="pad" style="${font};padding:20px 34px;border-top:1px solid #dce4da;font-size:12px;line-height:19px;color:#55695d">
${escape(ownershipNotice)}<br>${escape(m.address)}<br>
<a href="${escape(m.unsubscribe)}" style="color:#436152">Unsubscribe from invitations</a>
</td></tr></table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>`;
  return { html, text };
}
