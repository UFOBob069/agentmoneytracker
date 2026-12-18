"use client";

import { useState } from "react";
import { ArrowLeft, Send } from "lucide-react";
import { parseContacts } from "@/lib/contactImport";
import {
  followupAt,
  recruitingReady,
  templates,
  type Recruiting,
  type Contact,
  type Details,
  type Preview,
} from "@/lib/outreach";
import { MessagePreview } from "./mail";
import s from "./crm.module.css";

type Message = { contact: Contact; preview: Preview };
type ResponseData = {
  added: Contact[];
  messages: Message[];
  contact: Contact;
  preview: Preview;
};
type Props = {
  contacts: Contact[];
  initial?: Contact;
  configured: boolean;
  request: (body: object) => Promise<ResponseData>;
  update: (rows: Contact[]) => void;
  close: () => void;
};
export default function RecruitingDesk({
  contacts,
  initial,
  configured,
  request,
  update,
  close,
}: Props) {
  const first: Recruiting = initial?.recruit?.delivery?.accepted
    ? "followup"
    : "recruit";
  const [kind, setKind] = useState(first);
  const [draft, setDraft] = useState(
    initial?.[first]?.draft || templates[first],
  );
  const [ids, setIds] = useState<string[]>(
    initial && recruitingReady(initial, first, Date.now()) ? [initial.id] : [],
  );
  const [csv, setCsv] = useState<Details[]>([]);
  const [permission, setPermission] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const follow = kind === "followup";
  const now = Date.now();
  const eligible = contacts.filter((c) => recruitingReady(c, kind, now));
  const matches = eligible.filter((c) =>
    [c.name, c.brokerage, c.email]
      .join(" ")
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  const pending = contacts
    .filter((c) => c.permission && followupAt(c) > now)
    .sort((a, b) => followupAt(a) - followupAt(b));
  const conflicts = contacts.filter(
    (c) =>
      c[kind]?.delivery &&
      !c[kind]?.delivery?.accepted &&
      !c.optedOut &&
      c.permission,
  );
  const current = messages[index];
  const duplicates = new Set(contacts.map((c) => c.email));
  const fresh = csv.filter((c) => {
    if (duplicates.has(c.email)) return false;
    duplicates.add(c.email);
    return true;
  });
  async function run(work: () => Promise<void>) {
    setBusy(true);
    setStatus("");
    setError("");
    setConfirmed(false);
    try {
      await work();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Refresh and try again.");
    } finally {
      setBusy(false);
    }
  }
  function switchKind(next: Recruiting) {
    setKind(next);
    setDraft(templates[next]);
    setIds([]);
    setSearch("");
    setCsv([]);
    setPermission(false);
    setError("");
    setStatus("");
  }
  async function send() {
    let count = 0;
    for (const { contact, preview } of messages) {
      setStatus(
        "Sending " +
          (count + 1) +
          " of " +
          messages.length +
          " · " +
          contact.email,
      );
      const result = await request({
        action: "send",
        id: contact.id,
        kind,
        digest: preview.digest,
        confirmed: true,
      });
      update([result.contact]);
      count++;
      setIds((old) => old.filter((id) => id !== contact.id));
      setIndex(0);
      setMessages(messages.slice(count));
      setStatus(
        count +
          " accepted by Resend. " +
          (messages.length - count) +
          " remaining.",
      );
      if (count < messages.length) await new Promise((r) => setTimeout(r, 650));
    }
  }
  return (
    <section className={s.panel}>
      <div className={s.row}>
        <h2>Recruit agents</h2>
        <button className="secondary" disabled={busy} onClick={close}>
          <ArrowLeft size={16} /> Contacts
        </button>
      </div>
      {current ? (
        <>
          <p>
            {follow ? "Three-day follow-up" : "Recruiting email"} ·{" "}
            {messages.length} individual emails. Keep this tab open until
            sending finishes.
          </p>
          <div className={s.recipients}>
            {messages.map(({ contact }, i) => (
              <button
                key={contact.id}
                aria-pressed={i === index}
                onClick={() => setIndex(i)}
                disabled={busy}
              >
                {contact.email}
              </button>
            ))}
          </div>
          <MessagePreview
            preview={current.preview}
            email={current.contact.email}
            copy={async (value) => {
              try {
                await navigator.clipboard.writeText(value);
                setStatus("Copied.");
              } catch {
                setError("Copy unavailable.");
              }
            }}
          />
          {current.contact[kind]?.delivery && (
            <p className={s.alert}>
              Unconfirmed attempt. Check Resend activity first. Retry only if
              the email was not accepted, within 23 hours.
            </p>
          )}
          <label className={s.check}>
            <input
              type="checkbox"
              checked={confirmed}
              disabled={busy}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            I reviewed the recipients and message. Send each email separately.
          </label>
          {!configured && <p>Finish email setup before sending.</p>}
          <div className={s.actions}>
            <button
              className="action small"
              disabled={busy || !configured || !confirmed}
              onClick={() => run(send)}
            >
              <Send size={16} />{" "}
              {current.contact[kind]?.delivery
                ? "Retry identical email"
                : "Send " +
                  messages.length +
                  (messages.length === 1 ? " email" : " emails")}
            </button>
            <button
              className="secondary"
              disabled={busy}
              onClick={() => {
                setMessages([]);
                setConfirmed(false);
                setError("");
                setStatus("");
              }}
            >
              Back to list
            </button>
          </div>
        </>
      ) : (
        <>
          <div className={s.formats}>
            {(["recruit", "followup"] as const).map((k) => (
              <button
                key={k}
                disabled={busy}
                aria-pressed={k === kind}
                onClick={() => switchKind(k)}
              >
                {k === "recruit"
                  ? "First email"
                  : "Follow-ups · " +
                    contacts.filter((c) => recruitingReady(c, k, now)).length +
                    " due"}
              </button>
            ))}
          </div>
          {follow ? (
            <p>
              Ready 72 hours after the first email is accepted. Check for
              replies and signups before sending. Nothing sends automatically.
              {pending.length > 0 &&
                " Next up · " +
                  pending[0].name +
                  " on " +
                  new Date(followupAt(pending[0])).toLocaleString()}
            </p>
          ) : (
            <details
              className={s.ticket}
              open={!contacts.length || !!csv.length}
            >
              <summary>Import up to 20 contacts from CSV</summary>
              <p>
                Name and Email are required. Brokerage, Intro and Notes are
                optional. The opening line in Intro goes into the first email.
                Notes stay private.
              </p>
              <a
                className="underline"
                href="data:text/csv;charset=utf-8,Name%2CEmail%2CBrokerage%2CIntro%2CNotes%0D%0A"
                download="agent-contacts.csv"
              >
                Download CSV template
              </a>
              <input
                aria-label="Contacts CSV"
                type="file"
                accept=".csv,text/csv"
                disabled={busy}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  setCsv([]);
                  setPermission(false);
                  if (file)
                    void run(async () => {
                      if (file.size > 150000)
                        throw Error("Choose a CSV under 150 KB.");
                      setCsv(parseContacts(await file.text()));
                    });
                }}
              />
              {csv.length > 0 && (
                <>
                  <p>
                    {fresh.length} new · {csv.length - fresh.length} duplicates
                    or existing contacts skipped
                  </p>
                  {fresh.map((c) => (
                    <div key={c.email}>
                      {c.name} · {c.email}
                    </div>
                  ))}
                  <label className={s.check}>
                    <input
                      type="checkbox"
                      checked={permission}
                      onChange={(e) => setPermission(e.target.checked)}
                    />
                    I have permission to email all new contacts.
                  </label>
                  <button
                    className="secondary"
                    disabled={!fresh.length || busy}
                    onClick={() =>
                      run(async () => {
                        const { added } = await request({
                          action: "import",
                          rows: fresh,
                          permission,
                        });
                        update(added);
                        setIds(
                          added.filter((c) => c.permission).map((c) => c.id),
                        );
                        setSearch("");
                        setCsv([]);
                        setPermission(false);
                        setStatus(added.length + " imported. No emails sent.");
                      })
                    }
                  >
                    Import {fresh.length} contacts
                  </button>
                </>
              )}
            </details>
          )}
          {conflicts.map((c) => (
            <button
              className="secondary"
              key={c.id}
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const result = await request({
                    action: "view",
                    kind,
                    id: c.id,
                  });
                  if (
                    !result.preview ||
                    result.contact[kind]?.delivery?.accepted
                  )
                    throw Error("Refresh the contact list.");
                  setIndex(0);
                  setMessages([result]);
                })
              }
            >
              Review unconfirmed send · {c.email}
            </button>
          ))}
          <div className={s.batch}>
            <div>
              <div className={s.row}>
                <h3>{ids.length} of 20 selected</h3>
                <button
                  className="secondary"
                  disabled={busy}
                  onClick={() =>
                    setIds(
                      ids.length ? [] : matches.slice(0, 20).map((c) => c.id),
                    )
                  }
                >
                  {ids.length ? "Clear" : "Select up to 20"}
                </button>
              </div>
              <input
                aria-label="Search eligible contacts"
                placeholder="Name, email or brokerage"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <div className={s.candidates}>
                {matches.map((c) => (
                  <label key={c.id} className={s.check}>
                    <input
                      type="checkbox"
                      disabled={
                        busy || (!ids.includes(c.id) && ids.length >= 20)
                      }
                      checked={ids.includes(c.id)}
                      onChange={(e) =>
                        setIds(
                          e.target.checked
                            ? [...ids, c.id]
                            : ids.filter((id) => id !== c.id),
                        )
                      }
                    />
                    <span>
                      {c.name}{" "}
                      <small>
                        {c.email} {c[kind]?.draft && " · Draft"}
                      </small>
                    </span>
                  </label>
                ))}
              </div>
              <p>
                {matches.length} eligible. Only contacts with permission appear.
                Unsubscribed and previously sent addresses are excluded for this
                step.
              </p>
            </div>
            <fieldset disabled={busy}>
              <label>
                Subject
                <input
                  maxLength={180}
                  value={draft.subject}
                  onChange={(e) =>
                    setDraft({ ...draft, subject: e.target.value })
                  }
                />
              </label>
              <label>
                Message
                <textarea
                  rows={7}
                  maxLength={5000}
                  value={draft.body}
                  onChange={(e) => setDraft({ ...draft, body: e.target.value })}
                />
              </label>
              <p>
                We add the first name{!follow ? ", personal opening" : ""}, a
                yellow “Calculate my take-home” button and David’s signature.
              </p>
              {eligible.some((c) => ids.includes(c.id) && c[kind]?.draft) && (
                <p>
                  Previewing replaces the unsent draft for selected contacts.
                </p>
              )}
              <button
                className="action small"
                disabled={
                  !ids.length || !draft.subject.trim() || !draft.body.trim()
                }
                onClick={() =>
                  run(async () => {
                    const { messages } = await request({
                      action: "stage",
                      kind,
                      ids,
                      draft,
                    });
                    update(messages.map(({ contact }) => contact));
                    setIndex(0);
                    setMessages(messages);
                  })
                }
              >
                Save & preview {ids.length || ""} →
              </button>
            </fieldset>
          </div>
        </>
      )}
      {status && (
        <p className={s.notice} role="status">
          {status}
        </p>
      )}
      {error && (
        <p className={s.alert} role="alert">
          {error}{" "}
          {current && "Batch stopped. Check Resend before trying again."}
        </p>
      )}
    </section>
  );
}
