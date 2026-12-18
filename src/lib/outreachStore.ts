import "server-only";
import { randomBytes } from "node:crypto";
import { adminDb } from "./firebaseAdmin";
import { enroll, partners, normalEmail } from "./closingCircle";
import { stripe, STRIPE_CONFIG } from "./stripe";
import {
  deliver,
  hash,
  invitation,
  InviteError,
  MailRejected,
  missingMail,
} from "./invitation";
import {
  discounts,
  followupAt,
  recruitingReady,
  type Recruiting,
  retryWindow,
  unavailable,
  type Contact,
  type CopyDraft,
  type Details,
  type Kind,
  type Offer,
} from "./outreach";

export const contacts = adminDb
  .collection("privatePrograms")
  .doc("closingCircle")
  .collection("contacts");
type RecordData = Contact & { token: string };
export const stripeMode = () =>
  !stripe || STRIPE_CONFIG.PRODUCT_ID === "prod_xxx"
    ? null
    : /^(sk|rk)_live_/.test(process.env.STRIPE_SECRET_KEY || "")
      ? "live"
      : "test";

function details(input: Details): Details {
  function field(value: string, max: number) {
    if (typeof value !== "string" || value.length > max)
      throw new InviteError("Check the contact details.");
    return value.trim();
  }
  const name = field(input?.name, 80);
  const email = normalEmail(field(input.email, 254));
  if (
    !name ||
    /[\r\n]/.test(name) ||
    !/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(email)
  )
    throw new InviteError("Enter the agent’s name and a valid email.");
  return {
    name,
    email,
    brokerage: field(input.brokerage, 120),
    notes: field(input.notes, 2000),
    intro: field(input.intro, 350),
    permission: input.permission === true,
  };
}
function publicContact(record: RecordData) {
  const copy: Contact & { token?: string } = { ...record };
  delete copy.token;
  return copy;
}
export async function listContacts() {
  const rows = await contacts.orderBy("updated", "desc").get();
  return rows.docs.map((row) => publicContact(row.data() as RecordData));
}
export async function importContacts(rows: Details[], permission: boolean) {
  if (!Array.isArray(rows) || !rows.length || rows.length > 20)
    throw new InviteError("Choose 1–20 contacts per import.");
  const unique = new Map(
    rows.map((row) => {
      const data = details({ ...row, permission: permission === true });
      return [hash(data.email), data] as const;
    }),
  );
  return adminDb.runTransaction(async (tx) => {
    const entries = await Promise.all(
      [...unique].map(async ([id, data]) => {
        const ref = contacts.doc(id);
        return { id, ref, data, exists: (await tx.get(ref)).exists };
      }),
    );
    const added: Contact[] = [];
    for (const { id, ref, data, exists } of entries) {
      if (exists) continue;
      const row = { ...data, id, updated: Date.now() };
      tx.create(ref, { ...row, token: randomBytes(24).toString("hex") });
      added.push(row);
    }
    return added;
  });
}
export async function save(input: Details, existingId?: string) {
  const data = details(input);
  const id = hash(data.email);
  if (existingId && existingId !== id)
    throw new InviteError("Create a separate contact for another email.");
  await adminDb.runTransaction(async (tx) => {
    const ref = contacts.doc(id);
    const current = await tx.get(ref);
    if (current.exists && !existingId)
      throw new InviteError(
        "That email is already saved. Search for the contact to continue.",
      );
    if (existingId && !current.exists)
      throw new InviteError("Contact not found.");
    tx.set(
      ref,
      {
        ...data,
        id,
        updated: Date.now(),
        ...(current.exists ? {} : { token: randomBytes(24).toString("hex") }),
        ...(current.get("optedOut") ? { permission: false } : {}),
      },
      { merge: true },
    );
  });
  return id;
}

function ensureAllowed(record: RecordData) {
  if (record.optedOut) throw new InviteError("This contact has unsubscribed.");
}
async function change(
  id: string,
  update: (current: RecordData) => Partial<Contact>,
) {
  return adminDb.runTransaction(async (tx) => {
    const ref = contacts.doc(id);
    const snap = await tx.get(ref);
    if (!snap.exists) throw new InviteError("Contact not found.");
    const record = snap.data() as RecordData;
    const patch = update(record);
    if (!Object.keys(patch).length) return record;
    const next = { ...record, ...patch, updated: Date.now() };
    tx.set(ref, next);
    return next;
  });
}

async function issue(offer: Offer) {
  if (!stripe || !stripeMode())
    throw new InviteError("Set up Stripe and STRIPE_PRODUCT_ID first.");
  const { code, percent, expires } = offer;
  const expires_at = Math.floor(expires! / 1000);
  // A retry after a lost response must recover the same single-use promotion.
  const previous = (await stripe.promotionCodes.list({ code, limit: 1 }))
    .data[0];
  if (previous) {
    if (
      previous.metadata?.amtInvite !== code ||
      previous.coupon.percent_off !== percent ||
      !previous.active ||
      previous.times_redeemed
    )
      throw new InviteError("Check this code in Stripe before continuing.");
    return previous.id;
  }
  const coupon = await stripe.coupons.create(
    {
      percent_off: percent,
      duration: "once",
      applies_to: { products: [STRIPE_CONFIG.PRODUCT_ID] },
      max_redemptions: 1,
      redeem_by: expires_at,
      name: percent + "% off your first payment",
    },
    { idempotencyKey: "amt-coupon-" + code },
  );
  const promo = await stripe.promotionCodes.create(
    {
      coupon: coupon.id,
      code,
      max_redemptions: 1,
      expires_at,
      metadata: { amtInvite: code },
    },
    { idempotencyKey: "amt-promo-" + code },
  );
  return promo.id;
}

export async function prepare(id: string, kind: Kind, percent?: number) {
  if (kind !== "circle" && kind !== "promo")
    throw new InviteError("Write your message first.");
  const record = await change(id, (current) => {
    ensureAllowed(current);
    if (kind === "circle" || current.promo) return {};
    if (!stripeMode() || !discounts.includes(percent!))
      throw new InviteError("Choose an available Stripe discount.");
    const created = Date.now();
    return {
      promo: {
        code: "AMT" + randomBytes(7).toString("hex").toUpperCase(),
        percent: percent!,
        created,
        expires: created + 30 * 86400000,
      },
    };
  });
  if (kind === "circle" && !record.circle) {
    const code = await enroll(record.email);
    await change(id, (current) =>
      current.circle ? {} : { circle: { code, created: Date.now() } },
    );
  }
  if (kind === "promo" && !record.promo?.stripeId) {
    if (unavailable(record.promo!))
      throw new InviteError("This promotion has expired.");
    const stripeId = await issue(record.promo!);
    await change(id, (current) => ({ promo: { ...current.promo!, stripeId } }));
  }
}

export async function refresh(id: string, kind: Kind) {
  if (kind !== "circle" && kind !== "promo")
    throw new InviteError("Choose an offer.");
  const record = await change(id, () => ({}));
  const offer = record[kind];
  if (!offer) throw new InviteError("Prepare an invitation first.");
  if (kind === "circle") {
    const converted = !!(await partners.doc(offer.code).get()).get("uid");
    await change(id, (current) => ({
      circle: { ...current.circle!, converted },
    }));
  } else {
    if (!stripe || !offer.stripeId)
      throw new InviteError("Finish creating the Stripe code first.");
    const promo = await stripe.promotionCodes.retrieve(offer.stripeId);
    await change(id, (current) => ({
      promo: {
        ...current.promo!,
        converted: promo.times_redeemed > 0,
        inactive: !promo.active,
      },
    }));
  }
}

function validatedCopy(draft: CopyDraft, required: boolean) {
  if (
    typeof draft?.subject !== "string" ||
    !draft.subject.trim() ||
    draft.subject.length > 180 ||
    /[\p{Cc}\p{Zl}\p{Zp}]/u.test(draft.subject)
  )
    throw new InviteError("Use a single-line subject of up to 180 characters.");
  if (
    typeof draft.body !== "string" ||
    draft.body.length > 5000 ||
    draft.body.includes("\0") ||
    (required && !draft.body.trim())
  )
    throw new InviteError("Check your message. Use up to 5,000 characters.");
  return { subject: draft.subject.trim(), body: draft.body.trim() };
}

// Prepare all previews together. No provider call happens until the operator confirms.
export async function stage(ids: string[], kind: Recruiting, draft: CopyDraft) {
  if (
    !Array.isArray(ids) ||
    !ids.length ||
    ids.length > 20 ||
    new Set(ids).size !== ids.length ||
    ids.some((id) => typeof id !== "string" || !/^[a-f0-9]{64}$/.test(id))
  )
    throw new InviteError("Choose up to 20 different contacts.");
  const copy = validatedCopy(draft, true);
  return adminDb.runTransaction(async (tx) => {
    const entries = await Promise.all(
      ids.map(async (id) => {
        const ref = contacts.doc(id);
        const current = (await tx.get(ref)).data() as RecordData | undefined;
        if (!current || !recruitingReady(current, kind, Date.now()))
          throw new InviteError(
            "A contact is no longer eligible. Refresh the list before continuing.",
          );
        const offer: Offer = {
          code: "",
          created: Date.now(),
          draft: copy,
        };
        const record = { ...current, [kind]: offer, updated: Date.now() };
        const preview = invitation(record, kind).preview;
        return { ref, record, preview };
      }),
    );
    for (const { ref, record } of entries) tx.set(ref, record);
    return entries.map(({ record, preview }) => ({
      contact: publicContact(record),
      preview,
    }));
  });
}
export async function skipFollowup(id: string) {
  await change(id, (current) => {
    if (!followupAt(current) || current.followup?.delivery)
      throw new InviteError("No pending follow-up.");
    return { skipFollowup: true };
  });
}

// The recipient and all offer details come from the saved contact. An edit
// cannot release an outstanding attempt or replace a newer preview.
export async function compose(
  id: string,
  kind: Kind,
  draft: CopyDraft,
  expected?: string,
  previousId?: string,
) {
  if (kind === "recruit" || kind === "followup")
    throw new InviteError("Review this in Recruiting.");
  const copy = validatedCopy(draft, kind === "note");
  await change(id, (current) => {
    ensureAllowed(current);
    const offer = current[kind];
    if (!offer && kind !== "note")
      throw new InviteError("Prepare this offer first.");
    const prior = offer?.delivery;
    if (prior && !prior.accepted)
      throw new InviteError(
        "Check the unconfirmed send in Resend before continuing.",
      );
    if (offer && unavailable(offer))
      throw new InviteError("This offer is unavailable.");
    if (
      (offer ? invitation(current, kind).preview.digest : undefined) !==
        expected ||
      prior?.messageId !== previousId ||
      (prior && !prior.messageId)
    )
      throw new InviteError(
        "The message changed. Reopen this contact to review it.",
      );
    const next: Offer = offer
      ? { ...offer }
      : { code: "", created: Date.now() };
    next.draft = copy;
    if (!prior) return { [kind]: next };
    delete next.delivery;
    next.edition = randomBytes(16).toString("hex");
    const receipt = {
      kind,
      accepted: prior.accepted!,
      messageId: prior.messageId!,
    };
    return {
      [kind]: next,
      recent: [receipt, ...(current.recent || [])].slice(0, 10),
    };
  });
}

export async function view(id: string, kind: Kind) {
  const record = await change(id, () => ({}));
  const offer = record[kind];
  return {
    contact: publicContact(record),
    preview:
      !record.optedOut && offer && (kind !== "promo" || offer.stripeId)
        ? invitation(record, kind).preview
        : null,
  };
}

export async function send(id: string, kind: Kind, digest: string) {
  if (missingMail().length)
    throw new InviteError("Finish the email setup before sending.");
  if (kind === "promo") {
    if (stripeMode() !== "live" && process.env.NODE_ENV === "production")
      throw new InviteError("Test codes can’t be sent in production.");
    await refresh(id, kind);
  }
  const record = await change(id, (current) => {
    ensureAllowed(current);
    if (!current.permission)
      throw new InviteError("Confirm email permission before sending.");
    const offer = current[kind];
    if (!offer || unavailable(offer))
      throw new InviteError("This offer is unavailable.");
    const prior = offer.delivery;
    if (prior?.accepted)
      throw new InviteError("This invitation was already sent.");
    const now = Date.now();
    if (
      kind === "followup" &&
      (!followupAt(current) || followupAt(current) > now)
    )
      throw new InviteError("This follow-up is not due.");
    if (
      prior &&
      !prior.failed &&
      now - (prior.attempted ?? prior.started) < 60000
    )
      throw new InviteError("Already sending. Refresh in one minute.");
    if (
      prior &&
      (prior.digest !== digest || now - prior.started >= retryWindow)
    )
      throw new InviteError(
        "Check Resend activity. This attempt is locked to prevent duplicate mail.",
      );
    if (invitation(current, kind).preview.digest !== digest)
      throw new InviteError(
        "The preview changed. Reopen this invitation and review it.",
      );
    return {
      [kind]: {
        ...offer,
        delivery: {
          digest,
          started: prior?.started ?? now,
          attempted: now,
          ...(prior
            ? prior.template
              ? { template: prior.template }
              : {}
            : { template: "branded" }),
          ...(prior ? { retry: true } : {}),
        },
      },
    };
  });
  const delivery = record[kind]!.delivery!;
  let messageId: string;
  try {
    messageId = await deliver(invitation(record, kind));
  } catch (error) {
    const rejected = error instanceof MailRejected;
    // A subsequent rejection cannot establish what happened on an earlier timeout.
    const safeToCorrect = rejected && !delivery.retry;
    await change(id, (current) => {
      const saved = current[kind]!;
      if (
        saved.delivery?.accepted ||
        saved.delivery?.attempted !== delivery.attempted
      )
        return {};
      if (safeToCorrect) {
        const next = { ...saved };
        delete next.delivery;
        return { [kind]: next };
      }
      return { [kind]: { ...saved, delivery: { ...delivery, failed: true } } };
    });
    const reason = rejected
      ? error.message
      : "No delivery confirmation from Resend.";
    console.warn("[outreach]", reason);
    if (safeToCorrect) throw error;
    throw new InviteError(
      reason +
        " Check Resend Logs before retrying. Only the same message can be retried, within 23 hours of the first attempt.",
    );
  }
  await change(id, (current) => ({
    [kind]: {
      ...current[kind],
      delivery: { ...delivery, messageId, accepted: Date.now() },
    },
  }));
}
