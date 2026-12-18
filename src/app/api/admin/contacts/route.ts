import { NextResponse } from "next/server";
import { billingIdentity } from "@/lib/billingIdentity";
import { isOperator } from "@/lib/closingCircle";
import { InviteError, missingMail } from "@/lib/invitation";
import {
  compose,
  importContacts,
  stage,
  skipFollowup,
  listContacts,
  prepare,
  refresh,
  save,
  send,
  stripeMode,
  view,
} from "@/lib/outreachStore";

function json(data: object, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function POST(request: Request) {
  if (!isOperator(await billingIdentity(request)))
    return json({ error: "Verified operator account required." }, 403);
  try {
    const body = await request.json();
    const { action, kind } = body;
    if (action === "access") return json({ ok: true });
    if (action === "list")
      return json({
        contacts: await listContacts(),
        settings: { missing: missingMail(), stripe: stripeMode() },
      });
    if (action === "import")
      return json({ added: await importContacts(body.rows, body.permission) });
    if (kind === "recruit" || kind === "followup") {
      if (action === "stage")
        return json({ messages: await stage(body.ids, kind, body.draft) });
      if (!["view", "send"].includes(action))
        return json({ error: "Unknown recruiting request." }, 400);
    } else if (kind !== "circle" && kind !== "promo" && kind !== "note")
      return json({ error: "Choose an invitation." }, 400);
    const id = action === "save" ? await save(body.details, body.id) : body.id;
    if (typeof id !== "string" || !/^[a-f0-9]{64}$/.test(id))
      return json({ error: "Choose a contact." }, 400);
    if (action === "skip") await skipFollowup(id);
    else if (action === "prepare") await prepare(id, kind, body.percent);
    else if (action === "compose")
      await compose(id, kind, body.draft, body.digest, body.previousId);
    else if (action === "send") {
      if (body.confirmed !== true)
        return json({ error: "Review and confirm the email first." }, 400);
      await send(id, kind, body.digest);
    } else if (action === "refresh") await refresh(id, kind);
    else if (action !== "view" && action !== "save")
      return json({ error: "Unknown request." }, 400);
    return json(await view(id, kind));
  } catch (error) {
    if (error instanceof InviteError)
      return json({ error: error.message }, 400);
    return json(
      {
        error:
          "Could not complete the request. Refresh and check the contact before retrying.",
      },
      503,
    );
  }
}
