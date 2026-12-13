"use client";
import { useEffect, useState } from "react";
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  type User,
} from "firebase/auth";
import { auth } from "@/firebase";
import PayoutDesk from "./PayoutDesk";

type Account = {
  code?: string;
  admin?: boolean;
  statement?: { pending: number; available: number; paid: number };
};
const money = (cents: number) =>
  (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
const share = (code: string) => "https://www.agentmoneytracker.com/r/" + code;
async function request(user: User, action: string, email?: string) {
  const response = await fetch("/api/partners", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + (await user.getIdToken(true)),
    },
    body: JSON.stringify({ action, email }),
  });
  const data = await response.json();
  if (!response.ok) throw Error(data.error || "Try again in a moment.");
  return data;
}
export default function PartnerDesk() {
  const [user, setUser] = useState<User | null>(null),
    [account, setAccount] = useState<Account>({});
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [existing, setExisting] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [intro, setIntro] = useState("");
  const [invite, setInvite] = useState(""),
    [invited, setInvited] = useState("");
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [loading, setLoading] = useState(true);
  useEffect(() => {
    let generation = 0;
    const stop = onAuthStateChanged(auth, async (current) => {
      const id = ++generation;
      setUser(current);
      setAccount({});
      setInvited("");
      setInvite("");
      setFirstName("");
      setIntro("");
      setLoading(true);
      try {
        if (current?.emailVerified) {
          const result = await request(current, "status");
          if (id === generation)
            setAccount((previous) =>
              previous.code && !result.code ? previous : result,
            );
        }
      } catch {
        if (id === generation)
          setMessage("Could not load your partner account. Refresh to retry.");
      } finally {
        if (id === generation) setLoading(false);
      }
    });
    if (new URLSearchParams(location.search).has("link"))
      setMessage(
        "That referral link could not be found. Ask the agent to copy their link again.",
      );
    return () => {
      generation++;
      stop();
    };
  }, []);
  const invitation = [
    firstName.trim() ? "Hi " + firstName.trim() + "," : "Hi there,",
    intro.trim(),
    "I built Agent Money Tracker to help real estate agents see what’s left from a closing after their split, fees and tax set-aside. You can try it with a recent deal.",
    "Here’s your personal link: " + invited,
    "You can share it even if you don’t subscribe. Eligible new subscribers get a 60-day trial with a card, and you earn 30% of eligible payments for as long as they subscribe. Please mention that you may earn a commission when you share.",
    "Claim your link with this email at https://www.agentmoneytracker.com/partners#join. I’d love to hear what you’d change.",
    "David",
  ].filter(Boolean).join("\n\n");
  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try {
      await fn();
    } catch (e) {
      const code = (e as { code?: string }).code;
      setMessage(
        code === "auth/email-already-in-use"
          ? "You already have an account. Choose email sign-in below."
          : code?.startsWith("auth/")
            ? "Sign-in did not finish. Check your details and try again."
            : e instanceof Error
              ? e.message
              : "Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function join(current: User) {
    setAccount(await request(current, "join"));
  }
  async function copy(value: string) {
    await navigator.clipboard.writeText(value);
    setMessage("Copied to clipboard.");
  }
  return (
    <>
      <h2>
        {account.code ? "Your partner desk" : "Get your Closing Circle link"}
      </h2>
      {loading ? (
        <p role="status">Checking your account…</p>
      ) : !user ? (
        <>
          <p>Use the email where you want to receive payout updates.</p>
          <button
            className="action"
            disabled={busy}
            onClick={() =>
              run(async () => {
                const { user: member } = await signInWithPopup(
                  auth,
                  new GoogleAuthProvider(),
                );
                if (member.emailVerified) await join(member);
              })
            }
          >
            Join with Google
          </button>
          <details>
            <summary>Use an email address</summary>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void run(async () => {
                  const result = existing
                    ? await signInWithEmailAndPassword(auth, email, password)
                    : await createUserWithEmailAndPassword(
                        auth,
                        email,
                        password,
                      );
                  if (result.user.emailVerified) await join(result.user);
                  else {
                    await sendEmailVerification(result.user);
                    setMessage("Check your inbox, then confirm below.");
                  }
                });
              }}
            >
              <label>
                Email
                <input
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
              <label>
                Password
                <input
                  type="password"
                  minLength={6}
                  autoComplete={existing ? "current-password" : "new-password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
              <button disabled={busy} className="action">
                {existing
                  ? "Sign in and join"
                  : "Create my free partner account"}
              </button>
            </form>
            <button
              className="text-action"
              onClick={() => setExisting(!existing)}
            >
              {existing
                ? "Create a new account"
                : "Already registered? Sign in with email"}
            </button>
          </details>
        </>
      ) : !user.emailVerified ? (
        <>
          <p>Verify {user.email} to claim your link.</p>
          <button
            className="action"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await user.reload();
                if (!user.emailVerified)
                  throw Error("Open the verification email first.");
                await join(user);
              })
            }
          >
            I verified my email
          </button>{" "}
          <button
            className="secondary"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await sendEmailVerification(user);
                setMessage("Verification email sent.");
              })
            }
          >
            Send verification email
          </button>
        </>
      ) : !account.code ? (
        <>
          <p>
            Claim your link with {user.email}. If we reserved a link for you, it
            will appear here.
          </p>
          <button
            className="action"
            disabled={busy}
            onClick={() => run(() => join(user))}
          >
            Claim my free partner link
          </button>
        </>
      ) : (
        <>
          <label>
            Your referral link
            <input
              readOnly
              value={share(account.code)}
              onFocus={(e) => e.target.select()}
            />
          </label>
          <button
            className="action"
            disabled={busy}
            onClick={() => run(() => copy(share(account.code!)))}
          >
            Copy my link
          </button>{" "}
          <button
            className="secondary"
            disabled={busy}
            onClick={() =>
              run(() =>
                copy(
                  "I use this link to give other real estate agents 60 days to try Agent Money Tracker. See what you keep after each closing and track expenses between checks. I may earn a commission if you subscribe. " +
                    share(account.code!),
                ),
              )
            }
          >
            Copy a share message
          </button>
          {account.statement && (
            <p>
              <strong>{money(account.statement.pending)}</strong> pending ·{" "}
              <strong>{money(account.statement.available)}</strong> available
              balance · <strong>{money(account.statement.paid)}</strong> paid
            </p>
          )}
          <a href="mailto:support@agentmoneytracker.com?subject=Closing%20Circle%20product%20suggestion">
            Send a priority product suggestion →
          </a>
        </>
      )}
      {account.admin && (
        <details>
          <summary>Reserve a link for outreach</summary>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                const data = await request(user!, "invite", invite);
                setInvited(share(data.code));
              });
            }}
          >
            <label>
              First name
              <input value={firstName} maxLength={60} onChange={e => setFirstName(e.target.value)} />
            </label>
            <label>
              Personal opening line
              <input value={intro} maxLength={350} placeholder="What made you think of this agent?" onChange={e => setIntro(e.target.value)} />
            </label>
            <label>
              Agent email
              <input
                required
                type="email"
                disabled={busy}
                value={invite}
                onChange={(e) => {
                  setInvite(e.target.value);
                  setInvited("");
                }}
              />
            </label>
            <button disabled={busy} className="secondary">
              Prepare personal link
            </button>
          </form>
          {invited && (
            <>
              <label>
                Ready to share
                <input readOnly value={invited} />
              </label>
              <p className="whitespace-pre-wrap break-words">{invitation}</p>
              <button className="secondary" onClick={() => run(() => copy(invitation))}>
                Copy personal invitation
              </button>{" "}
              <a href={"mailto:" + encodeURIComponent(invite).replace("%40", "@") + "?subject=" + encodeURIComponent("Your Agent Money Tracker partner link") + "&body=" + encodeURIComponent(invitation)}>
                Open email draft
              </a>
            </>
          )}
        </details>
      )}
      {account.admin && user && <PayoutDesk user={user} />}
      {message && <p role="status">{message}</p>}
    </>
  );
}
