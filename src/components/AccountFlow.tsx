"use client";
import Link from "next/link";
import Image from "next/image";
import { Check, Gift } from "lucide-react";
import styles from "./TrialSignup.module.css";
import { useEffect, useState } from "react";
import { preconnect } from "react-dom";
import { useRouter } from "next/navigation";
import {
  createUserWithEmailAndPassword,
  getAdditionalUserInfo,
  type User,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
} from "firebase/auth";
import { continueWithGoogle, signInFailure } from "../lib/signIn";
import { auth } from "../lib/firebaseAuth";
import { useSubscription } from "../hooks/useSubscription";
import { plans, returnPath, track, type Plan } from "../lib/offer";
import { promoPattern } from "../lib/outreach";
import { companyName } from "../lib/company";
import { reportMetaCheckout } from "../lib/adsConversions";

export default function AccountFlow({
  signup = false,
  partnerOffer = false,
  cardFree = false,
}: {
  signup?: boolean;
  partnerOffer?: boolean;
  cardFree?: boolean;
}) {
  const { user, active, loading, error: accessError } = useSubscription();
  const router = useRouter();
  preconnect("https://accounts.google.com");
  preconnect("https://apis.google.com");
  preconnect("https://www.googleapis.com", { crossOrigin: "anonymous" });
  const [bonus, setBonus] = useState(partnerOffer);
  const [promo, setPromo] = useState("");
  const trialDays = bonus ? 60 : 30;
  const [plan, setPlan] = useState<Plan>("monthly"),
    [next, setNext] = useState("/dashboard"),
    [ready, setReady] = useState(false);
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState("");
  const [googleError, setGoogleError] = useState("");
  const [googlePending, setGooglePending] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);
  const adminSignIn = !signup && next === "/admin";
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const code = new URLSearchParams(location.hash.slice(1)).get("promo");
    setPromo(code && promoPattern.test(code) ? code : "");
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
    // The admin sign-in form doubles as an account switcher. An existing
    // session must not bounce someone back to the denied page.
    if (!adminSignIn && ready && user && !loading && !accessError && (!signup || active || cardFree))
      router.replace(next);
  }, [adminSignIn, ready, user, loading, signup, active, cardFree, next, router, accessError]);
  async function authenticate(google: boolean) {
    if (busy) return;
    setBusy(true);
    setGooglePending(google);
    setGoogleError("");
    setError("");
    setMessage("");
    const method = google ? "google" : "email";
    const startedAt = performance.now();
    const signupPlan = cardFree ? "free" : plan;
    if (signup) track("signup_attempt", { method, plan: signupPlan });
    try {
      const result = google
        ? await continueWithGoogle(next === "/admin")
        : signup
          ? await createUserWithEmailAndPassword(auth, email, password)
          : await signInWithEmailAndPassword(auth, email.trim(), password);
      setGooglePending(false);
      if (adminSignIn) {
        router.replace("/admin");
        return;
      }
      const newAccount = getAdditionalUserInfo(result)?.isNewUser === true;
      if (signup) track("signup_auth_success", {
        method, plan: signupPlan, new_account: newAccount, elapsed_ms: Math.round(performance.now() - startedAt),
      });
      if (newAccount) {
        track("sign_up", { method, plan: signupPlan });
        try {
          // The production pixel queues events while its library loads.
          window.fbq?.("track", "CompleteRegistration");
        } catch {
          // A blocked pixel must never interrupt signup or checkout.
        }
      }
      if (signup && !cardFree) await checkout(result.user);
    } catch (err) {
      const failure = signInFailure(err, method, signup);
      if (signup) track("signup_error", {
        method, plan: signupPlan, reason: failure.reason, elapsed_ms: Math.round(performance.now() - startedAt),
      });
      if (google) setGoogleError(failure.message);
      else setError(failure.message);
    } finally {
      setGooglePending(false);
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
          promotionCode: promo || undefined,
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
  const checkoutNote = signup && !cardFree && (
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
      {googlePending ? "Opening Google…" : signup ? "Sign up with Google" : "Continue with Google"}
    </button>
  );
  const billingCycle = signup && !cardFree && (
    <fieldset disabled={busy}>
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
  );
  const signinLink = cardFree ? "/signin?next=" + encodeURIComponent(next) :
    "/signin?next=" +
    encodeURIComponent(
      "/signup?plan=" + plan + "&next=" + encodeURIComponent(next) + (promo ? "#promo=" + promo : ""),
    );
  return (
    <main className={signup ? styles.layout : "auth-panel"}>
      <div className={signup ? "auth-panel " + styles.formPanel : undefined}>
        {!signup && <p className="eyebrow">Agent Money Tracker</p>}
        <h1>
          {cardFree ? "Save your first closing free" : signup ? `Start your ${trialDays}-day trial` : next === "/admin" ? "Sign in to Agent CRM" : "Welcome back."}
        </h1>
        {cardFree && (
          <p className={styles.lead}>
            {next.startsWith("/deals?estimate=") ? "Your numbers will open in your dashboard." : "See what’s yours after your split, fees and tax set-aside."}
            {" "}<strong>No card required.</strong>
          </p>
        )}
        {cardFree && bonus && (
          <p className={styles.referralOffer}>Your referral includes a 60-day trial instead of 30 if you upgrade on this browser while eligible.</p>
        )}
        {signup && !cardFree && (
          <>
            <p className={styles.lead}>{next.startsWith("/deals?estimate=")
              ? "Keep the closing you just calculated and see it in your Deals."
              : "See what you can pay yourself from your next closing, after your split, fees, and taxes."}</p>
            {bonus && (
              <aside className={styles.referralOffer} aria-label="Referral offer">
                <Gift size={22} aria-hidden="true" />
                <div>
                  <strong>Your referral gives you an extra month free</strong>
                  <p>With the link shared with you, new subscribers get 60 days free instead of the usual 30.</p>
                </div>
              </aside>
            )}

            {promo && <aside className={styles.referralOffer}>
              <Gift size={22} aria-hidden="true" />
              <div><strong>Promo code {promo}</strong>
                <p>Confirm your discount at Stripe Checkout. Regular prices are shown below.</p>
                <button type="button" disabled={busy} className="underline" onClick={() => {
                  history.replaceState(history.state, "", location.pathname + location.search);
                  setPromo("");
                  setError("");
                }}>Remove code</button>
              </div>
            </aside>}
            <p className={styles.price}>
              <strong>$0 today.</strong> Card required. After {trialDays} days,{" "}
              {offer.price}/{offer.period}. Cancel anytime.
              {plan === "yearly" &&
                " Nearly 2 months free with annual billing."}
            </p>
          </>
        )}
        {!ready || (loading && !adminSignIn) ? (
          <p role="status">Checking your account…</p>
        ) : !user || adminSignIn ? (
          <>
            {auth.config.authDomain && ["handler.js", "iframe.js"].map(file => (
              <link key={file} rel="prefetch" href={`https://${auth.config.authDomain}/__/auth/${file}`} />
            ))}
            {adminSignIn && user && <p>Currently signed in as {user.email}. Enter your admin credentials to switch accounts.</p>}
            {!adminSignIn && <div className={styles.googleFrame}>{googleButton}</div>}
            {googlePending && <p className={styles.googleStatus} role="status">Waiting for Google. Choose your account in the sign-in window to continue.</p>}
            {googleError && <p role="alert" className="error">{googleError}</p>}
            {signup && (
              <button
                type="button"
                className={emailOpen ? styles.emailToggle : styles.emailSignup}
                aria-expanded={emailOpen}
                aria-controls="email-auth-form"
                onClick={() => {
                  setEmailOpen(!emailOpen);
                  setGoogleError("");
                }}
              >
                {emailOpen ? "Hide email form" : "Sign up with email →"}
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
              <button className={styles.primaryAction} disabled={busy}>
                {busy ? "Please wait…" : cardFree ? "Create my free account →" : signup ? trialAction : "Sign in"}
              </button>
            </form>
            {billingCycle}
            {checkoutNote}
            {!signup && (
              <button
                className="text-action"
                disabled={busy}
                onClick={async () => {
                  setError("");
                  setGoogleError("");
                  setMessage("");
                  if (!email.trim())
                    return setMessage(
                      "Enter your email above to request a reset link.",
                    );
                  setBusy(true);
                  try {
                    await sendPasswordResetEmail(auth, email.trim(), adminSignIn
                      ? { url: "https://www.agentmoneytracker.com/signin?next=/admin" }
                      : undefined);
                    setMessage(
                      "If an account matches, check your inbox for a reset link.",
                    );
                  } catch {
                    setError(
                      "Unable to send a reset link. Check the email and retry.",
                    );
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {adminSignIn ? "Set or reset password" : "Forgot password?"}
              </button>
            )}
            {adminSignIn ? (
              <div className={styles.googleFrame}>{googleButton}</div>
            ) : <p>
              {signup ? "Already have an account? " : "New here? "}
              <Link
                className="text-action"
                href={
                  signup
                    ? signinLink
                    : "/signup?free=1&next=" + encodeURIComponent(next)
                }
              >
                {signup ? "Sign in" : "Create a free account"} →
              </Link>
            </p>}
          </>
        ) : signup && !active && !cardFree ? (
          <>
            <p>Signed in as {user.email}</p>
            {billingCycle}
            <p className={styles.finalClose}>
              {next.startsWith("/deals?estimate=")
                ? "Your saved closing is ready for review."
                : "Your first closing, expenses, and mileage belong in one place."}
            </p>
            <button
              className={styles.primaryAction}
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
        {signup && !cardFree && !active && (
          <p><Link className="text-action" href={"/signup?free=1&next=" + encodeURIComponent(next.startsWith("/deals?estimate=") ? next : "/dashboard")}>Track one closing free without a card →</Link></p>
        )}
        {message && <p role="status">{message}</p>}
        {(error || (!adminSignIn && accessError)) && (
          <p role="alert" className="error">
            {error || accessError}
          </p>
        )}
        {signup && (
          <p className={styles.legal}>
            By signing up, you agree to {companyName}’s{" "}
            <a href="/terms">Terms of use</a>. See our{" "}
            <a href="/privacy">Privacy notice</a>.
          </p>
        )}
      </div>
      {signup && (
        <aside className={styles.included} aria-labelledby="trial-includes">
          {cardFree ? <>
            <h2 id="trial-includes">Your free workspace</h2>
            <ul>
              <li><Check aria-hidden="true" />Run unlimited commission estimates</li>
              <li><Check aria-hidden="true" />Save and update one closing</li>
              <li><Check aria-hidden="true" />See your take-home and tax set-aside together</li>
            </ul>
          </> : <>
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
          </>}
        </aside>
      )}
    </main>
  );
}
