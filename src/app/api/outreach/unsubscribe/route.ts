import { contacts } from "@/lib/outreachStore";
import { ownershipNotice } from "@/lib/company";

function page(content: string, status = 200) {
  return new Response(
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Agent Money Tracker</title><body style="font:18px system-ui;color:#153f31;margin:10% auto;max-width:32rem;padding:20px"><strong>Agent Money Tracker</strong>${content}<footer><p><small>${ownershipNotice} <a href="/privacy">Privacy notice</a></small></p></footer></body></html>`,
    {
      status,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
        "X-Robots-Tag": "noindex",
      },
    },
  );
}

// A mail scanner opening a link must never change the recipient’s preferences.
export function GET() {
  return page(
    '<h1>Stop invitations?</h1><p>This only affects outreach emails. Your account and partner link will stay active.</p><form method="post"><button style="font:inherit;padding:12px;background:#ffda56;border-radius:10px">Unsubscribe</button></form>',
  );
}
export async function POST(request: Request) {
  const key = new URL(request.url).searchParams.get("key");
  if (!key || !/^[a-f0-9]{48}$/.test(key))
    return page("<p>Invalid link.</p>", 400);
  const match = await contacts.where("token", "==", key).limit(1).get();
  if (match.empty) return page("<p>Invalid link.</p>", 400);
  await match.docs[0].ref.update({
    optedOut: true,
    permission: false,
    updated: Date.now(),
  });
  return page(
    "<h1>You're unsubscribed.</h1><p>We won’t send you any more invitations.</p>",
  );
}
