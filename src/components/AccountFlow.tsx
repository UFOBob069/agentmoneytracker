"use client";
import Link from "next/link";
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
export default function AccountFlow({ signup = false }: { signup?: boolean }) {
  const { user, active, loading, error: accessError } = useSubscription();
  const router = useRouter();
  const [plan, setPlan] = useState<Plan>("monthly"),
    [next, setNext] = useState("/dashboard"),
    [ready, setReady] = useState(false);
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState("");
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    setPlan(q.get("plan") === "yearly" ? "yearly" : "monthly");
    setNext(returnPath(q.get("next")));
    setReady(true);
    if (q.has("canceled"))
      setMessage(
        "Checkout was canceled. Your plan selection is ready when you are.",
      );
  }, []);
  useEffect(() => {
    if (ready && user && !loading && !accessError && (!signup || active))
      router.replace(next);
  }, [ready, user, loading, signup, active, next, router, accessError]);
  async function authenticate(google: boolean) {
    setBusy(true);
    setError("");
    setMessage(google ? "Choose your Google account in the sign-in window." : "");
    try {
      const result = google
        ? await signInWithPopup(auth, new GoogleAuthProvider())
        : signup
          ? await createUserWithEmailAndPassword(auth, email, password)
          : await signInWithEmailAndPassword(auth, email, password);
      if (getAdditionalUserInfo(result)?.isNewUser)
        track("sign_up", { method: google ? "google" : "email" });
      if (signup) await checkout(result.user);
    } catch (err) {
      const code = (err as { code?: string }).code;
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
      setBusy(false);setMessage("");
    }
  }
  async function checkout(account: User) {
    setBusy(true);
    setError("");
    try {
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
          next,
          visitor,
        }),
      });
      const data = await res.json();
      if (!res.ok)
        throw Error(data.error || "Checkout is unavailable. Please retry.");
      if (new URL(data.url, location.origin).hostname === "checkout.stripe.com")
        track("begin_checkout", { plan });
      location.assign(data.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout is unavailable.");
      setBusy(false);
    }
  }
  const offer = plans[plan];
  const signinLink =
    "/signin?next=" +
    encodeURIComponent(
      "/signup?plan=" + plan + "&next=" + encodeURIComponent(next),
    );
  return (
    <main className="auth-panel">
      <p className="eyebrow">Agent Money Tracker</p>
      <h1>{signup ? "Start your 30-day trial" : "Welcome back."}</h1>
      {signup && next.startsWith("/deals?estimate=") && (
        <p className="notice">Your closing estimate is ready. Continue to open it in Deals with your split, fees, and tax reserve filled in.</p>
      )}
      {signup && (
        <>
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
                  {plans[id].label} · {plans[id].price}
                </button>
              ))}
            </div>
          </fieldset>
          <p className="notice">
            <b>$0 today · Cancel anytime.</b> Then {offer.price}/{offer.period} after 30
            days. {plan === "yearly" ? "Nearly 2 months free with annual billing. " : ""}Payment method
            required. Cancel before renewal in Settings. <a href="/terms">Terms</a> · <a href="/privacy">Privacy</a>
          </p>
        </>
      )}
      {loading || !ready ? (
        <p role="status">Checking your account…</p>
      ) : !user ? (
        <>
          <button
            className="secondary"
            disabled={busy}
            onClick={() => authenticate(true)}
          >
            Continue with Google
          </button>
          <form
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
              {busy
                ? "Please wait…"
                : signup
                  ? "Create account and go to checkout"
                  : "Sign in"}
            </button>
          </form>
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
                signup ? signinLink : "/signup?next=" + encodeURIComponent(next)
              }
            >
              {signup ? "Sign in" : "Start my free trial"} →
            </Link>
          </p>
        </>
      ) : signup && !active ? (
        <>
          <p>Signed in as {user.email}</p>
          <button
            className="primary"
            disabled={busy || !!accessError}
            onClick={() => checkout(user)}
          >
            {busy ? "Opening Stripe…" : "Continue to secure checkout →"}
          </button>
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
    </main>
  );
}
