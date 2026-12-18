export type Recruiting = "recruit" | "followup";
export type Kind = "circle" | "promo" | "note" | Recruiting;
export type CopyDraft = { subject: string; body: string };
export type MailReceipt = { kind: Kind; accepted: number; messageId: string };
export type Details = {
  name: string;
  email: string;
  brokerage: string;
  notes: string;
  intro: string;
  permission: boolean;
};
export type Offer = {
  draft?: CopyDraft;
  edition?: string;
  code: string;
  created: number;
  percent?: number;
  expires?: number;
  stripeId?: string;
  converted?: boolean;
  inactive?: boolean;
  delivery?: {
    template?: "founder" | "branded";
    retry?: boolean;
    started: number;
    attempted?: number;
    digest: string;
    accepted?: number;
    messageId?: string;
    failed?: boolean;
  };
};
export type Contact = Details & {
  id: string;
  updated: number;
  optedOut?: boolean;
  circle?: Offer;
  promo?: Offer;
  note?: Offer;
  recruit?: Offer;
  followup?: Offer;
  skipFollowup?: boolean;
  recent?: MailReceipt[];
};
export type Preview = {
  body: string;
  from: string;
  replyTo: string;
  subject: string;
  text: string;
  html: string;
  link: string;
  share: string;
  digest: string;
};
export type Settings = { missing: string[]; stripe: "live" | "test" | null };
export const discounts = [20, 30, 50];
export const retryWindow = 23 * 60 * 60 * 1000;
export const site = "https://www.agentmoneytracker.com";
export const templates: Record<Recruiting, CopyDraft> = {
  recruit: {
    subject: "Congrats on the closing!",
    body: "I built Agent Money Tracker to answer one question after a sale. How much of that commission check can you actually spend?\n\nEnter your split, fees and what you want to set aside for taxes. You can save your first closing free, with no card required. I’d love to hear what you think.",
  },
  followup: {
    subject: "How did the numbers look?",
    body: "Did you get a chance to try the calculator? You can use your last closing to see how much more you’d keep after hitting your cap.\n\nIf there’s a fee or split you couldn’t model, hit reply and let me know.",
  },
};
export function followupAt(c: Contact) {
  const accepted = c.recruit?.delivery?.accepted;
  return accepted &&
    !c.followup?.delivery?.accepted &&
    !c.skipFollowup &&
    !c.optedOut
    ? accepted + 72 * 3600000
    : 0;
}
export function recruitingReady(c: Contact, kind: Recruiting, now: number) {
  if (!c.permission || c.optedOut || c[kind]?.delivery) return false;
  if (kind === "recruit") return true;
  const due = followupAt(c);
  return !!due && due <= now;
}
export const promoPattern = /^AMT[A-F0-9]{14}$/;
export function unavailable(offer: Offer) {
  return (
    !!offer.expires &&
    (offer.expires <= Date.now() || !!offer.inactive || !!offer.converted)
  );
}
