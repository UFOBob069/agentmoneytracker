"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Copy,
  History,
  Monitor,
  Pencil,
  Smartphone,
  TextAlignStart,
} from "lucide-react";
import type {
  Contact,
  CopyDraft,
  Kind,
  MailReceipt,
  Preview,
} from "@/lib/outreach";
import s from "./crm.module.css";
import { site } from "@/lib/outreach";

const formats = [
  ["Desktop", Monitor],
  ["Mobile", Smartphone],
  ["Text", TextAlignStart],
] as const;

export function MessagePreview({
  preview,
  email,
  copy,
  edit,
}: {
  preview: Preview;
  email: string;
  copy: (value: string) => void;
  edit?: () => void;
}) {
  const [mode, setMode] = useState<"Desktop" | "Mobile" | "Text">("Desktop");
  return (
    <>
      <div className={s.row}>
        <h3 className={s.previewTitle}>Email preview</h3>
        {edit && (
          <button className="secondary" onClick={edit}>
            <Pencil size={15} /> Edit email
          </button>
        )}
      </div>
      <div className={s.message}>
        <div className={s.envelope}>
          <strong>{preview.subject}</strong>
          <dl>
            <dt>From</dt>
            <dd>{preview.from}</dd>
            <dt>To</dt>
            <dd>{email}</dd>
            <dt>Reply to</dt>
            <dd>{preview.replyTo}</dd>
          </dl>
        </div>
        <div
          className={s.formats}
          role="group"
          aria-label="Email preview format"
        >
          {formats.map(([label, Icon]) => (
            <button
              key={label}
              aria-pressed={mode === label}
              onClick={() => setMode(label)}
            >
              <Icon size={15} />
              {label}
            </button>
          ))}
        </div>
        {mode === "Text" ? (
          <pre>{preview.text}</pre>
        ) : (
          <iframe
            title="Invitation preview"
            className={mode === "Mobile" ? s.phone : undefined}
            referrerPolicy="no-referrer"
            sandbox=""
            srcDoc={preview.html.replaceAll(
              'src="' + site + "/email/",
              'src="/email/',
            )}
          />
        )}
      </div>
      <div className={s.copyRow}>
        <button onClick={() => copy(preview.text)}>
          <Copy size={14} />
          Copy text
        </button>
        <button onClick={() => copy(preview.html)}>
          <Copy size={14} />
          Copy HTML
        </button>
      </div>
    </>
  );
}

export function EmailEditor({
  contact,
  kind,
  preview,
  busy,
  onCancel,
  onPreview,
}: {
  contact: Contact;
  kind: Kind;
  preview: Preview | null;
  busy: boolean;
  onCancel?: () => void;
  onPreview: (draft: CopyDraft) => void;
}) {
  const note = kind === "note";
  const sent = !!contact[kind]?.delivery?.accepted;
  const fresh = note && sent;
  const [subject, setSubject] = useState(fresh ? "" : (preview?.subject ?? ""));
  const [body, setBody] = useState(fresh ? "" : (preview?.body ?? ""));
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onPreview({ subject, body });
      }}
    >
      <h3>
        {note
          ? "Write a personal email"
          : sent
            ? "Prepare a resend"
            : "Personalize your invitation"}
      </h3>
      <p>To {contact.email}</p>
      {sent && !note && (
        <p className={s.confirm}>
          Resend already accepted a previous invitation for this agent. The new
          draft reuses the same{" "}
          {kind === "circle"
            ? "referral link"
            : "single-use code and expiration date"}
          . You’ll confirm separately before resending.
        </p>
      )}
      <fieldset disabled={busy}>
        <label>
          Subject
          <input
            required
            value={subject}
            maxLength={180}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="A quick follow-up from David"
          />
        </label>
        <label>
          {note ? "Message" : "Personal opening"}
          <textarea
            rows={note ? 8 : 4}
            required={note}
            maxLength={5000}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="It was great meeting you at the open house."
          />
        </label>
        <p>
          We’ll add “Hi {contact.name.split(/\s+/)[0]},”{" "}
          {note
            ? "and David’s signature."
            : "plus the offer and David’s signature."}{" "}
          Your private notes stay in the CRM.
        </p>
        <div className={s.actions}>
          <button
            className="action small"
            disabled={!subject.trim() || (note && !body.trim())}
          >
            Save & preview
          </button>
          {onCancel && (
            <button type="button" className="secondary" onClick={onCancel}>
              Cancel
            </button>
          )}
        </div>
      </fieldset>
    </form>
  );
}

const labels = {
  recruit: "Recruiting email",
  followup: "Three-day follow-up",
  note: "Personal email",
  promo: "Stripe promo",
  circle: "Closing Circle",
};
export function RecentEmails({ contact }: { contact: Contact }) {
  const history: MailReceipt[] = [...(contact.recent || [])];
  for (const kind of [
    "circle",
    "promo",
    "note",
    "recruit",
    "followup",
  ] as const) {
    const d = contact[kind]?.delivery;
    if (d?.accepted && d.messageId)
      history.push({ kind, accepted: d.accepted, messageId: d.messageId });
  }
  if (!history.length) return null;
  return (
    <details className={s.history}>
      <summary>
        <History size={16} /> Recent emails
      </summary>
      <p>Resend accepted these messages. Open a receipt to check delivery.</p>
      {history
        .sort((a, b) => b.accepted - a.accepted)
        .slice(0, 10)
        .map((h) => (
          <a
            key={h.messageId}
            href={
              "https://resend.com/emails/" + encodeURIComponent(h.messageId)
            }
            target="_blank"
            rel="noopener noreferrer"
          >
            <CheckCircle2 size={15} />
            {labels[h.kind]}
            <time dateTime={new Date(h.accepted).toISOString()}>
              {new Date(h.accepted).toLocaleString()}
            </time>
          </a>
        ))}
    </details>
  );
}
