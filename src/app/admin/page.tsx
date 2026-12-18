"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import type { User } from "firebase/auth";
import {
  ArrowLeft,
  Check,
  CircleDollarSign,
  Copy,
  Mail,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Send,
  TicketPercent,
  Users,
} from "lucide-react";
import { useSubscription } from "@/hooks/useSubscription";
import { continueWithGoogle, signInFailure } from "@/lib/signIn";
import {
  discounts,
  followupAt,
  recruitingReady,
  retryWindow,
  unavailable,
  type Contact,
  type Details,
  type Kind,
  type Preview,
  type Settings,
} from "@/lib/outreach";
import s from "./crm.module.css";
import { EmailEditor, MessagePreview, RecentEmails } from "./mail";
import RecruitingDesk from "./RecruitingDesk";

const date = (time: number) =>
  new Date(time).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
const status = (c: Contact) =>
  c.optedOut
    ? "Unsubscribed"
    : c.promo?.converted
      ? "Redeemed"
      : c.circle?.converted
        ? "Claimed"
        : c.recruit?.delivery?.accepted ||
            c.circle?.delivery?.accepted ||
            c.promo?.delivery?.accepted ||
            c.note?.delivery?.accepted ||
            c.recent?.length
          ? "Sent"
          : c.circle || c.promo?.stripeId || c.note || c.recruit
            ? "Prepared"
            : "New";
const defaultKind = (c: Contact) =>
  c.note && !c.note.delivery?.accepted
    ? "note"
    : c.promo && (!c.circle || c.promo.created > c.circle.created)
      ? "promo"
      : "circle";

class AccessDenied extends Error {}

async function request(user: User, body: object) {
  const res = await fetch("/api/admin/contacts", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + (await user.getIdToken()),
    },
    body: JSON.stringify(body),
  });
  const result = await res.json();
  if (res.status === 403) throw new AccessDenied(result.error);
  if (!res.ok) throw Error(result.error || "Could not load contacts.");
  return result;
}

function AdminSignIn({ current }: { current?: User }) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  async function chooseAccount() {
    setPending(true);
    setMessage("");
    try {
      // Opening or dismissing the chooser leaves the current session intact.
      const result = await continueWithGoogle(true);
      if (result.user.uid === current?.uid) location.reload();
    } catch (error) {
      setMessage(signInFailure(error, "google").message);
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      {current && (
        <p>
          Signed in as <strong>{current.email}</strong>. We couldn’t verify
          admin access for this account.
        </p>
      )}
      <p>Use your admin email and Agent Money Tracker password.</p>
      <div className={s.actions}>
        <Link className="action small" href="/signin?next=/admin">
          {current ? "Switch account with email" : "Sign in with email"}
        </Link>
        <button
          className="secondary"
          disabled={pending}
          onClick={chooseAccount}
        >
          <Image src="/google-g.svg" alt="" width={20} height={20} />
          {pending
            ? "Opening Google…"
            : current
              ? "Switch Google account"
              : "Continue with Google"}
        </button>
      </div>
      {message && (
        <p role="alert" className={s.alert}>
          {message}
        </p>
      )}
    </>
  );
}
export default function Admin() {
  const { user, loading } = useSubscription();
  return (
    <main className={s.crm}>
      {user ? (
        <Desk key={user.uid} user={user} />
      ) : (
        <div className={s.panel}>
          <h1>Agent CRM</h1>
          {loading ? <p>Checking access…</p> : <AdminSignIn />}
        </div>
      )}
    </main>
  );
}

function Desk({ user }: { user: User }) {
  const [batch, setBatch] = useState<{ initial?: Contact }>();
  const [denied, setDenied] = useState(false);
  const [settings, setSettings] = useState<Settings>();
  const [rows, setRows] = useState<Contact[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All contacts");
  const [contact, setContact] = useState<Contact>();
  const [editing, setEditing] = useState(false);
  const [kind, setKind] = useState<Kind>("circle");
  const [percent, setPercent] = useState(20);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [composing, setComposing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  useEffect(() => {
    let current = true;
    request(user, { action: "list" })
      .then((data) => {
        if (!current) return;
        setSettings(data.settings);
        setRows(data.contacts);
        setEditing(!data.contacts.length);
      })
      .catch((e) => {
        if (!current) return;
        if (e instanceof AccessDenied) setDenied(true);
        else setError(e.message);
      });
    return () => {
      current = false;
    };
  }, [user]);
  function reset() {
    setConfirm(false);
    setNotice("");
    setError("");
  }
  function selectNew() {
    reset();
    setComposing(false);
    setContact(undefined);
    setPreview(null);
    setKind("circle");
    setPercent(20);
    setEditing(true);
  }
  async function run(
    action: string,
    id = contact?.id,
    choice = kind,
    details?: Details,
    draft?: { subject: string; body: string },
  ) {
    reset();
    setBusy(true);
    try {
      const data = await request(user, {
        action,
        id,
        kind: choice,
        details,
        draft,
        previousId: contact?.[choice]?.delivery?.messageId,
        confirmed: action === "send" && confirm,
        percent,
        digest: preview?.digest,
      });
      const next: Contact = data.contact;
      setRows((old) =>
        [next, ...old.filter((c) => c.id !== next.id)].sort(
          (a, b) => b.updated - a.updated,
        ),
      );
      setContact(next);
      if (action === "view" && id !== contact?.id) window.scrollTo(0, 0);
      setPreview(data.preview);
      setComposing(false);
      setKind(choice);
      setEditing(false);
      if (action === "save") {
        setSearch("");
        setFilter("All contacts");
        setNotice("Contact saved.");
      }
      if (action === "send")
        setNotice("Resend accepted the invitation for " + next.email + ".");
      if (action === "prepare") setNotice("Ready to review. No email sent.");
      if (action === "compose")
        setNotice("Draft saved. Review the email below before sending.");
      if (action === "refresh") setNotice("Status updated.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again.");
      if (action === "send") {
        // An uncertain send may have created a lock even if the response was lost.
        try {
          const latest = await request(user, {
            action: "view",
            id,
            kind: choice,
          });
          setContact(latest.contact);
          setPreview(latest.preview);
          setRows((old) => old.map((c) => (c.id === id ? latest.contact : c)));
        } catch {
          setError(
            "Reopen the contact and check Resend activity before trying again.",
          );
        }
      }
    } finally {
      setBusy(false);
    }
  }
  async function copy(value: string) {
    reset();
    try {
      await navigator.clipboard.writeText(value);
      setNotice("Copied to clipboard.");
    } catch {
      setError("Select the text to copy it manually.");
    }
  }
  if (!settings)
    return (
      <div className={s.panel}>
        <h1>Agent CRM</h1>
        {denied ? (
          <AdminSignIn current={user} />
        ) : (
          <p role="status">{error || "Checking admin access…"}</p>
        )}
        {error && (
          <button className="secondary" onClick={() => location.reload()}>
            Try again
          </button>
        )}
      </div>
    );
  const matches = rows.filter(
    (c) =>
      (filter === "All contacts" || status(c) === filter) &&
      [c.name, c.email, c.brokerage, c.promo?.code, c.circle?.code].some((v) =>
        v?.toLowerCase().includes(search.trim().toLowerCase()),
      ),
  );
  const offer = contact?.[kind];
  const due = rows.filter((c) =>
    recruitingReady(c, "followup", Date.now()),
  ).length;
  const followAt = contact && followupAt(contact);
  if (batch)
    return (
      <RecruitingDesk
        contacts={rows}
        initial={batch.initial}
        configured={!settings.missing.length}
        request={(body) => request(user, body)}
        update={(changed) =>
          setRows((old) => [
            ...changed,
            ...old.filter((c) => !changed.some((r) => r.id === c.id)),
          ])
        }
        close={() => {
          reset();
          setBatch(undefined);
          setContact(undefined);
          setEditing(false);
          setComposing(false);
          setPreview(null);
        }}
      />
    );
  const delivery = offer?.delivery;
  const retryUntil = delivery ? delivery.started + retryWindow : 0;
  const locked =
    !!delivery &&
    (delivery.digest !== preview?.digest || Date.now() >= retryUntil);
  const circle = kind === "circle";
  const note = kind === "note";
  const disabled = !!offer && unavailable(offer);
  const active = editing || !!contact;
  const feedback = (
    <div aria-live="polite">
      {error ? (
        <p className={s.alert} role="alert">
          {error}
        </p>
      ) : (
        (notice || busy) && (
          <p className={s.notice}>{busy ? "Working…" : notice}</p>
        )
      )}
    </div>
  );

  return (
    <>
      <div className={s.top}>
        <div>
          <p className={s.kicker}>Admin workspace</p>
          <h1>Agent CRM</h1>
        </div>
        <div className={s.actions}>
          <button
            className="secondary"
            disabled={busy}
            onClick={() => setBatch({})}
          >
            Recruit agents · CSV {due > 0 && "· " + due + " due"}
          </button>
          <button className="action small" disabled={busy} onClick={selectNew}>
            <Plus size={18} /> New contact
          </button>
        </div>
      </div>
      {settings.missing.length > 0 && (
        <details className={s.setup}>
          <summary>
            Email setup incomplete · You can still prepare and copy links
          </summary>
          <p>
            Set {settings.missing.join(", ")} on the server to send through
            Resend.
          </p>
        </details>
      )}
      <div className={s.grid}>
        <aside className={s.panel + " " + (active ? s.hide : "")}>
          <div className={s.row}>
            <h2>Contacts</h2>
            <span className={s.tag}>{rows.length}</span>
          </div>
          <div className={s.search}>
            <Search size={17} />
            <input
              aria-label="Search contacts"
              placeholder="Name, email, brokerage…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            aria-label="Filter contacts"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            {[
              "All contacts",
              "New",
              "Prepared",
              "Sent",
              "Claimed",
              "Redeemed",
              "Unsubscribed",
            ].map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
          <div className={s.list}>
            {matches.map((c) => (
              <button
                key={c.id}
                disabled={busy}
                aria-pressed={c.id === contact?.id}
                onClick={() => run("view", c.id, defaultKind(c))}
              >
                <strong>{c.name}</strong>
                <span className={s.tag}>{status(c)}</span>
                <small>{c.brokerage || c.email}</small>
              </button>
            ))}
            {!matches.length && (
              <p>
                {rows.length
                  ? "No matching contacts."
                  : "Your saved agents will appear here."}
              </p>
            )}
          </div>
        </aside>
        <section className={s.panel + " " + (!active ? s.hide : "")}>
          <button
            className={s.back}
            disabled={busy}
            onClick={() => {
              reset();
              setEditing(false);
              setContact(undefined);
            }}
          >
            <ArrowLeft size={16} /> All contacts
          </button>
          {editing ? (
            <form
              key={contact?.id || "new"}
              onSubmit={(e) => {
                e.preventDefault();
                const form = new FormData(e.currentTarget);
                const field = (key: string) => String(form.get(key) || "");
                void run("save", contact?.id, kind, {
                  name: field("name"),
                  email: field("email"),
                  brokerage: field("brokerage"),
                  intro: field("intro"),
                  notes: field("notes"),
                  permission: form.has("permission"),
                });
              }}
            >
              <h2>{contact ? "Edit contact" : "Add an agent"}</h2>
              <p>
                Save their details, then send an invitation, discount or
                personal email.
              </p>
              <fieldset disabled={busy} className={s.fields}>
                <label>
                  Name
                  <input
                    name="name"
                    autoComplete="off"
                    required
                    maxLength={80}
                    defaultValue={contact?.name}
                    placeholder="Alex Morgan"
                  />
                </label>
                <label>
                  Email
                  <input
                    name="email"
                    type="email"
                    autoComplete="off"
                    required
                    readOnly={!!contact}
                    maxLength={254}
                    defaultValue={contact?.email}
                    placeholder="alex@example.com"
                  />
                </label>
                <label>
                  Brokerage
                  <input
                    name="brokerage"
                    maxLength={120}
                    defaultValue={contact?.brokerage}
                    placeholder="Optional"
                  />
                </label>
                <label>
                  Personal opening line
                  <textarea
                    name="intro"
                    rows={2}
                    maxLength={350}
                    defaultValue={contact?.intro}
                    placeholder="It was great meeting you at the open house."
                  />
                </label>
                <label>
                  Private notes
                  <textarea
                    name="notes"
                    rows={2}
                    maxLength={2000}
                    defaultValue={contact?.notes}
                    placeholder="Only visible in the CRM"
                  />
                </label>
                <label className={s.check}>
                  <input
                    name="permission"
                    type="checkbox"
                    disabled={contact?.optedOut}
                    defaultChecked={contact?.permission}
                  />
                  {contact?.optedOut
                    ? "Unsubscribed from invitations"
                    : "I have permission to email this agent."}
                </label>
              </fieldset>
              {feedback}
              <div className={s.actions}>
                <button disabled={busy} className="action small">
                  Save contact
                </button>
                <button
                  type="button"
                  className="secondary"
                  disabled={busy}
                  onClick={() => {
                    reset();
                    setEditing(false);
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : !contact ? (
            <div className={s.blank}>
              <Users size={40} />
              <h2>Who’s next?</h2>
              <p>Select an agent or add a contact to prepare an invitation.</p>
              {feedback}
            </div>
          ) : (
            <>
              <div className={s.row}>
                <div>
                  <h2>{contact.name}</h2>
                  <p>
                    {contact.email}
                    {contact.brokerage && " · " + contact.brokerage}
                  </p>
                </div>
                <button
                  className="secondary"
                  disabled={busy}
                  onClick={() => {
                    reset();
                    setEditing(true);
                  }}
                >
                  <Pencil size={15} /> Edit
                </button>
              </div>
              {contact.notes && (
                <details className={s.notes}>
                  <summary>Private notes</summary>
                  <p>{contact.notes}</p>
                </details>
              )}
              {contact.optedOut ? (
                <p className={s.alert}>
                  Unsubscribed. Invitations are blocked for this address.
                </p>
              ) : (
                <>
                  <div className={s.ticket}>
                    <strong>Recruiting</strong>
                    <p>
                      {contact.followup?.delivery?.accepted
                        ? "Follow-up sent"
                        : contact.skipFollowup
                          ? "Follow-up skipped"
                          : followAt
                            ? "Follow-up due " +
                              new Date(followAt).toLocaleString()
                            : "Invite this agent to calculate their take-home."}
                    </p>
                    {!contact.permission ? (
                      <p>Edit the contact to confirm email permission.</p>
                    ) : (
                      (!contact.recruit?.delivery?.accepted || !!followAt) && (
                        <div className={s.actions}>
                          {(!followAt || followAt <= Date.now()) && (
                            <button
                              className="secondary"
                              disabled={busy}
                              onClick={() => setBatch({ initial: contact })}
                            >
                              {followAt
                                ? "Review follow-up"
                                : "Prepare recruiting email"}
                            </button>
                          )}
                          {!!followAt && !contact.followup?.delivery && (
                            <button
                              disabled={busy}
                              onClick={() => {
                                if (
                                  window.confirm(
                                    "Skip this contact’s three-day follow-up?",
                                  )
                                )
                                  void run("skip");
                              }}
                            >
                              Skip follow-up
                            </button>
                          )}
                        </div>
                      )
                    )}
                  </div>
                  <div className={s.options}>
                    {(["circle", "promo", "note"] as Kind[]).map((k) => (
                      <button
                        key={k}
                        disabled={busy}
                        aria-pressed={k === kind}
                        onClick={() => run("view", contact.id, k)}
                      >
                        {k === "circle" ? (
                          <CircleDollarSign />
                        ) : k === "note" ? (
                          <Mail />
                        ) : (
                          <TicketPercent />
                        )}
                        <strong>
                          {k === "circle"
                            ? "Closing Circle"
                            : k === "note"
                              ? "Email"
                              : "Stripe promo"}
                        </strong>
                        <small>
                          {contact[k]?.delivery?.accepted
                            ? "Sent " + date(contact[k]!.delivery!.accepted!)
                            : k === "circle"
                              ? "Earn 30% recurring"
                              : k === "note"
                                ? "Personal note"
                                : "One-time discount"}
                        </small>
                      </button>
                    ))}
                  </div>
                  {composing || (note && !preview) ? (
                    <EmailEditor
                      key={contact.id + kind}
                      contact={contact}
                      kind={kind}
                      preview={preview}
                      busy={busy}
                      onCancel={
                        preview
                          ? () => {
                              reset();
                              setComposing(false);
                            }
                          : undefined
                      }
                      onPreview={(draft) =>
                        run("compose", contact.id, kind, undefined, draft)
                      }
                    />
                  ) : !preview ? (
                    <>
                      <h3>
                        {circle
                          ? "Give " +
                            contact.name.split(" ")[0] +
                            " a link to share"
                          : "Create a single-use promo code"}
                      </h3>
                      {circle ? (
                        <p>
                          We’ll reserve a personal link for this email. They can
                          share it immediately and claim their earnings later.
                        </p>
                      ) : (
                        <>
                          <p>
                            Anyone with the code can use it once within 30 days.
                            Applies to the first payment on either plan.
                          </p>
                          <label>
                            Stripe discount{" "}
                            {settings.stripe &&
                              "· " + settings.stripe + " mode"}
                            <select
                              disabled={busy || !!offer}
                              value={offer?.percent || percent}
                              onChange={(e) =>
                                setPercent(Number(e.target.value))
                              }
                            >
                              {discounts.map((d) => (
                                <option key={d} value={d}>
                                  {d}% off
                                </option>
                              ))}
                            </select>
                          </label>
                          {!settings.stripe && (
                            <p className={s.alert}>
                              Configure Stripe and STRIPE_PRODUCT_ID first.
                            </p>
                          )}
                        </>
                      )}
                      <button
                        className="action small"
                        disabled={busy || (!circle && !settings.stripe)}
                        onClick={() => run("prepare")}
                      >
                        {circle ? "Prepare partner link" : "Create Stripe code"}{" "}
                        →
                      </button>
                      <p>Nothing is sent until you confirm.</p>
                    </>
                  ) : (
                    offer && (
                      <>
                        {!note && (
                          <details className={s.ticket}>
                            <summary>
                              {circle
                                ? "Partner link & sharing tools"
                                : "Promo code & offer link"}
                            </summary>
                            <div className={s.row}>
                              <strong>
                                {circle
                                  ? offer.converted
                                    ? "Partner claimed"
                                    : "Personal referral link"
                                  : offer.converted
                                    ? "Redeemed"
                                    : disabled
                                      ? "Unavailable"
                                      : offer.percent +
                                        "% off · Expires " +
                                        date(offer.expires!)}
                              </strong>
                              <button
                                disabled={busy}
                                onClick={() => run("refresh")}
                              >
                                <RefreshCw size={14} /> Check{" "}
                                {circle ? "claim" : "redemption"}
                              </button>
                            </div>
                            {!circle && (
                              <div className={s.row}>
                                <code>{offer.code}</code>
                                <button
                                  disabled={!!disabled}
                                  onClick={() => copy(offer.code)}
                                >
                                  <Copy size={14} /> Copy code
                                </button>
                              </div>
                            )}
                            <div className={s.row}>
                              <code>{preview.link}</code>
                              <button
                                disabled={!!disabled}
                                onClick={() => copy(preview.link)}
                              >
                                <Copy size={14} /> Copy link
                              </button>
                            </div>
                            {circle && (
                              <button onClick={() => copy(preview.share)}>
                                <Copy size={14} /> Copy share message
                              </button>
                            )}
                          </details>
                        )}
                        {delivery?.accepted ? (
                          <>
                            <p className={s.notice}>
                              <Check size={16} /> Accepted by Resend on{" "}
                              {date(delivery.accepted)} · {delivery.messageId}
                            </p>
                            {!disabled && (
                              <button
                                disabled={busy}
                                className="secondary"
                                onClick={() => {
                                  reset();
                                  setComposing(true);
                                }}
                              >
                                <Mail size={16} />
                                {note
                                  ? "Write another email"
                                  : "Prepare a resend"}
                              </button>
                            )}
                          </>
                        ) : (
                          !disabled && (
                            <>
                              <MessagePreview
                                preview={preview}
                                email={contact.email}
                                copy={copy}
                                edit={
                                  delivery || busy
                                    ? undefined
                                    : () => {
                                        reset();
                                        setComposing(true);
                                      }
                                }
                              />
                              {!contact.permission && (
                                <p>
                                  Edit the contact to confirm email permission
                                  before sending.
                                </p>
                              )}
                              {delivery && (
                                <p className={s.alert}>
                                  Previous send unconfirmed. Check{" "}
                                  <a
                                    className="underline"
                                    href="https://resend.com/logs"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                  >
                                    Resend Logs
                                  </a>{" "}
                                  for{" "}
                                  {new Date(delivery.started).toLocaleString()}{" "}
                                  before retrying.
                                  {locked
                                    ? " Sending is locked because the message or sender changed, or the retry window closed."
                                    : " Only retry the identical message before " +
                                      new Date(retryUntil).toLocaleString() +
                                      "."}
                                </p>
                              )}
                              {confirm ? (
                                <div className={s.confirm}>
                                  <strong>
                                    {offer.edition && !note
                                      ? "Resend this"
                                      : "Send this"}{" "}
                                    {note
                                      ? "email"
                                      : circle
                                        ? "partner invitation"
                                        : "discount"}{" "}
                                    to {contact.email}?
                                  </strong>
                                  <div className={s.actions}>
                                    <button
                                      className="action small"
                                      disabled={busy || locked}
                                      onClick={() => run("send")}
                                    >
                                      <Send size={16} />{" "}
                                      {offer.edition && !note
                                        ? "Confirm resend"
                                        : "Confirm send"}
                                    </button>
                                    <button
                                      className="secondary"
                                      onClick={() => setConfirm(false)}
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <button
                                  className="action small"
                                  disabled={
                                    busy ||
                                    locked ||
                                    !contact.permission ||
                                    !!settings.missing.length
                                  }
                                  onClick={() => setConfirm(true)}
                                >
                                  <Send size={16} />{" "}
                                  {offer.edition && !note
                                    ? "Review & resend"
                                    : "Review & send"}
                                </button>
                              )}
                            </>
                          )
                        )}
                      </>
                    )
                  )}
                </>
              )}
              {feedback}
              <RecentEmails contact={contact} />
            </>
          )}
        </section>
      </div>
    </>
  );
}
