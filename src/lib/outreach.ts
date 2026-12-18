export type Kind = "circle" | "promo" | "note";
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
export const promoPattern = /^AMT[A-F0-9]{14}$/;
export function unavailable(offer: Offer) {
  return (
    !!offer.expires &&
    (offer.expires <= Date.now() || !!offer.inactive || !!offer.converted)
  );
}
