"use client";
import Link from "next/link";
import Image from "next/image";
import { Check, Gift } from "lucide-react";
import styles from "./TrialSignup.module.css";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  getAdditionalUserInfo,
  type User,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
} from "firebase/auth";
import { auth } from "../firebase";
import { useSubscription } from "../hooks/useSubscription";
import { plans, returnPath, track, type Plan } from "../lib/offer";
import { reportMetaCheckout } from "../lib/adsConversions";
export default function AccountFlow({
  signup = false,
  partnerOffer = false,
}: {
  signup?: boolean;
  partnerOffer?: boolean;
}) {
  const { user, active, loading, error: accessError } = useSubscription();
  const router = useRouter();
  const [bonus, setBonus] = useState(partnerOffer);
  const trialDays = bonus ? 60 : 30;
  const [plan, setPlan] = useState<Plan>("monthly"),
    [next, setNext] = useState("/dashboard"),
    [ready, setReady] = useState(false);
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState("");
  const [emailOpen, setEmailOpen] = useState(false);
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    setPlan(q.get("plan") === "yearly" ? "yearly" : "monthly");
    setNext(returnPath(q.get("next")));
    setReady(true);
    if (q.get("canceled") === "1") {
      track("checkout_cancel_return", { plan: q.get("plan") === "yearly" ? "yearly" : "monthly" });
      setMessage(
        "Checkout was canceled. Your plan selection is ready when you are.",
      );
    }
  }, []);
  useEffect(() => {
    if (ready && user && !loading && !accessError && (!signup || active))
      router.replace(next);
  }, [ready, user, loading, signup, active, next, router, accessError]);
  async function authenticate(google: boolean) {
    setBusy(true);
    setError("");
    setMessage(
      google ? "Choose your Google account in the sign-in window." : "",
    );
    if (signup) track("signup_attempt", { method: google ? "google" : "email", plan });
    try {
      const result = google
        ? await signInWithPopup(auth, new GoogleAuthProvider())
        : signup
          ? await createUserWithEmailAndPassword(auth, email, password)
          : await signInWithEmailAndPassword(auth, email, password);
      if (getAdditionalUserInfo(result)?.isNewUser) {
        track("sign_up", { method: google ? "google" : "email" });
        try {
          // The production pixel queues events while its library loads.
          window.fbq?.("track", "CompleteRegistration");
        } catch {
          // A blocked pixel must never interrupt signup or checkout.
        }
      }
      if (signup) await checkout(result.user);
    } catch (err) {
      const code = (err as { code?: string }).code;
      if (signup) track("signup_error", { method: google ? "google" : "email", reason: code === "auth/popup-closed-by-user" ? "popup_closed" : code === "auth/email-already-in-use" ? "existing_account" : "auth_error" });
      setError(
        code === "auth/email-already-in-use"
          ? "This email already has an account. Sign in below to continue."
          : code === "auth/weak-password"
            ? "Choose a password with at least six characters."
            : code === "auth/popup-closed-by-user"
              ? "Google sign-in was closed. You can retry or use email."
              : "We couldn’t complete sign-in. Check your details and try again.",
      );
    } finally {
      setBusy(false);
      setMessage("");
    }
  }
  async function checkout(account: User) {
    setBusy(true);
    setError("");
    try {
      track("checkout_request", { plan });
      let visitor: string | null = null;
      try {
        visitor = localStorage.getItem("amt.visitor");
      } catch {
        /* Checkout also works without analytics storage. */
      }
      const res = await fetch("/api/stripe/create-checkout-session", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + (await account.getIdToken()),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          planType: plan,
          expectBonus: bonus,
          next,
          visitor,
        }),
      });
      const data = await res.json();
      if (data.bonusUnavailable) {
        setBonus(false);
        throw Error(
          "This account is ineligible for the referral extension. Review the standard trial before continuing.",
        );
      }
      if (!res.ok)
        throw Error(data.error || "Checkout is unavailable. Please retry.");
      if (new URL(data.url, location.origin).hostname === "checkout.stripe.com") {
        track("begin_checkout", { plan });
        await reportMetaCheckout(data.checkoutEventId, plan);
      }
      location.assign(data.url);
    } catch (err) {
      track("checkout_error", { plan });
      setError(err instanceof Error ? err.message : "Checkout is unavailable.");
      setBusy(false);
    }
  }
  const offer = plans[plan];
  const trialAction = `Start my ${trialDays}-day free trial →`;
  const checkoutNote = signup && (
    <p className={styles.checkoutNote}>
      {next.startsWith("/deals?estimate=") && (
        <>Your saved estimate will open in Deals. </>
      )}
      Cancel in Settings before your trial ends to avoid a charge.
    </p>
  );
  const googleButton = (
    <button
      type="button"
      className={styles.googleButton}
      disabled={busy}
      onClick={() => authenticate(true)}
    >
      <Image src="/google-g.svg" alt="" width={20} height={20} />
      {signup ? "Sign up with Google" : "Continue with Google"}
    </button>
  );
  const signinLink =
    "/signin?next=" +
    encodeURIComponent(
      "/signup?plan=" + plan + "&next=" + encodeURIComponent(next),
    );
  return (
    <main className={signup ? styles.layout : "auth-panel"}>
      <div className={signup ? "auth-panel " + styles.formPanel : undefined}>
        {!signup && <p className="eyebrow">Agent Money Tracker</p>}
        <h1>
          {signup ? `Start your ${trialDays}-day trial` : "Welcome back."}
        </h1>
        {signup && (
          <>
            {bonus && (
              <aside className={styles.referralOffer} aria-label="Referral offer">
                <Gift size={22} aria-hidden="true" />
                <div>
                  <strong>Your referral gives you an extra month free</strong>
                  <p>With the link shared with you, new subscribers get 60 days free instead of the usual 30.</p>
                </div>
              </aside>
            )}
            <fieldset>
              <legend>Choose your billing cycle</legend>
              <div className="flex gap-2 my-3">
                {(Object.keys(plans) as Plan[]).map((id) => (
                  <button
                    key={id}
                    type="button"
                    className={plan === id ? "action small" : "secondary"}
                    aria-pressed={plan === id}
                    onClick={() => setPlan(id)}
                  >
                    <span>{plans[id].label}</span>{" "}
                    <span>{plans[id].price}</span>
                  </button>
                ))}
              </div>
            </fieldset>
            <p className={styles.price}>
              <strong>$0 today.</strong> Card required. After {trialDays} days,{" "}
              {offer.price}/{offer.period}.
              {plan === "yearly" &&
                " Nearly 2 months free with annual billing."}
            </p>
          </>
        )}
        {loading || !ready ? (
          <p role="status">Checking your account…</p>
        ) : !user ? (
          <>
            {googleButton}
            {signup && (
              <button
                type="button"
                className={styles.emailToggle}
                aria-expanded={emailOpen}
                aria-controls="email-auth-form"
                onClick={() => setEmailOpen(!emailOpen)}
              >
                Sign up with email
              </button>
            )}
            <form
              id="email-auth-form"
              hidden={signup && !emailOpen}
              onSubmit={(e) => {
                e.preventDefault();
                authenticate(false);
              }}
            >
              <label>
                Email
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
              <label>
                Password
                <input
                  type="password"
                  required
                  minLength={signup ? 6 : undefined}
                  autoComplete={signup ? "new-password" : "current-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
              <button className="primary" disabled={busy}>
                {busy ? "Please wait…" : signup ? trialAction : "Sign in"}
              </button>
            </form>
            {checkoutNote}
            {!signup && (
              <button
                className="text-action"
                onClick={async () => {
                  setError("");
                  if (!email)
                    return setMessage(
                      "Enter your email above to request a reset link.",
                    );
                  try {
                    await sendPasswordResetEmail(auth, email);
                    setMessage(
                      "If an account matches, check your inbox for a reset link.",
                    );
                  } catch {
                    setError(
                      "Unable to send a reset link. Check the email and retry.",
                    );
                  }
                }}
              >
                Forgot password?
              </button>
            )}
            <p>
              {signup ? "Already have an account? " : "New here? "}
              <Link
                className="text-action"
                href={
                  signup
                    ? signinLink
                    : "/signup?next=" + encodeURIComponent(next)
                }
              >
                {signup ? "Sign in" : "Start my free trial"} →
              </Link>
            </p>
          </>
        ) : signup && !active ? (
          <>
            <p>Signed in as {user.email}</p>
            <p className={styles.finalClose}>
              {next.startsWith("/deals?estimate=")
                ? "Your saved closing is ready for review."
                : "Your first closing, expenses, and mileage belong in one place."}
            </p>
            <button
              className="primary"
              disabled={busy || !!accessError}
              onClick={() => checkout(user)}
            >
              {busy ? "Opening Stripe…" : trialAction}
            </button>
            {checkoutNote}
          </>
        ) : (
          <p>Opening your workspace…</p>
        )}
        {message && <p role="status">{message}</p>}
        {(error || accessError) && (
          <p role="alert" className="error">
            {error || accessError}
          </p>
        )}
        {signup && (
          <p className={styles.legal}>
            <a href="/terms">Terms</a> · <a href="/privacy">Privacy</a>
          </p>
        )}
      </div>
      {signup && (
        <aside className={styles.included} aria-labelledby="trial-includes">
          <h2 id="trial-includes">Inside your trial</h2>
          <ul>
            <li>
              <Check aria-hidden="true" />
              Take-home pay for each closing
            </li>
            <li>
              <Check aria-hidden="true" />
              Expenses, receipts, and mileage in one place
            </li>
            <li>
              <Check aria-hidden="true" />A cash plan between commission checks
            </li>
          </ul>
        </aside>
      )}
    </main>
  );
}
