"use client";
import HomeNavigation from "../components/HomeNavigation";
import StickyTrial from "../components/StickyTrial";
import { flushSync } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useSubscription } from "../hooks/useSubscription";

export default function Header({ children }: { children: React.ReactNode }) {
  const { user, active, subscription, loading, error } = useSubscription();
  const [open, setOpen] = useState(false);
  const [operator, setOperator] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  const home = path === "/";
  const finishSignup = user && !loading && !error && !active && !subscription?.status;
  const identity = user?.displayName?.trim() || user?.email || "Account";
  const trialButton = <Link data-free-placement="header" className="action small header-trial" href="/signup?free=1">Start free</Link>;
  if (path === "/my-commission") {
    return <>
      <header className="brand-header">
        <div className="nav-inner">
          <Link className="wordmark" href="/"><span className="brand-mark" aria-hidden="true" />Agent Money Tracker</Link>
          <Link href={user ? "/dashboard" : "/signin"}>{user ? "Dashboard" : "Sign in"}</Link>
        </div>
      </header>
      {children}
    </>;
  }
  if (path === "/for-agents" && !user) {
    return (
      <>
        <header className="brand-header agent-header">
          <div className="nav-inner">
            <Link className="wordmark" href="/"><span className="brand-mark" aria-hidden="true" />Agent Money Tracker</Link>
            <Link href="/signin">Sign in</Link>
            {trialButton}
          </div>
        </header>
        {children}
        <StickyTrial page="/for-agents" />
      </>
    );
  }
  const links = user
    ? [
        ["Dashboard", "/dashboard"],
        ["Deals", "/deals"],
        ["Expenses", "/expenses"],
        ["Mileage", "/mileage"],
        ["Settings", "/settings"],
        ["Refer & earn 30%", "/partners"],
      ]
    : home
      ? [["For real estate agents", "/for-agents"]]
      : [
          ["Calculator", "/commission-calculator"],
          ["For real estate agents", "/for-agents"],
          ["Pricing", "/pricing"],
        ];
  return (
    <>
      <header className={`brand-header${home ? " home-header" : ""}${user ? " member-header" : ""}`}>
        <div className="nav-inner">
          <Link className="wordmark" href="/">
            <span className="brand-mark" aria-hidden="true" />
            Agent Money Tracker
          </Link>
          {home && !user && trialButton}
          <button
            className="menu-toggle"
            type="button"
            aria-expanded={open}
            aria-controls="site-nav"
            onClick={() => setOpen(!open)}
          >
            Menu
          </button>
          <nav
            aria-label="Main navigation"
            id="site-nav"
            className={open ? "nav-links expanded" : "nav-links"}
          >
            {links.map(([name, href]) => (
              <Link
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                aria-current={path === href ? "page" : undefined}
              >
                {name}
              </Link>
            ))}
            {!user && (
              <>
                <Link href="/signin">Sign in</Link>
                {!home && (
                  <Link data-free-placement="header" className="action small" href="/signup?free=1">
                    Start free
                  </Link>
                )}
              </>
            )}
          </nav>
          {user && (
            <details key={path} className="account-menu"
              onToggle={async event => {
                if (!event.currentTarget.open || !user.emailVerified || operator === user.uid) return;
                try {
                  const response = await fetch("/api/admin/contacts", {
                    method: "POST",
                    headers: { Authorization: "Bearer " + await user.getIdToken(), "Content-Type": "application/json" },
                    body: JSON.stringify({action:"access"}),
                  });
                  if (response.ok) setOperator(user.uid);
                } catch { /* The account menu works offline. */ }
              }}
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
              }}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  event.currentTarget.open = false;
                  event.currentTarget.querySelector("summary")?.focus();
                }
              }}
            >
              <summary aria-label={`Signed in as ${identity}. Account options`}>{Array.from(identity)[0].toUpperCase()}</summary>
              <div className="account-options">
                <small>Signed in as</small>
                <strong>{user.email || identity}</strong>
                <Link href="/settings">Account settings</Link>
                {operator === user.uid && <Link href="/admin">Agent CRM</Link>}
                <button
                  onClick={async () => {
                    setSignOutError("");
                    flushSync(() => setSigningOut(true));
                    try {
                      const { auth, signOut } = await import("../lib/firebaseAuth");
                      await signOut(auth);
                      window.location.replace("/");
                    } catch {
                      setSigningOut(false);
                      setSignOutError(
                        "Sign-out did not finish. Please try again.",
                      );
                    }
                  }}
                  disabled={signingOut}
                >
                  Sign out
                </button>
              </div>
            </details>
          )}
        </div>
        {home && <HomeNavigation />}
      </header>
      {home && finishSignup && !signingOut && (
        <aside className="home-resume" aria-label="Free account">
          <div className="wrapper">
            <div>
              <strong>You’re signed in{user?.displayName?.trim() ? ", " + user.displayName.trim().split(/\s+/)[0] : ""}.</strong>
              <p>Track your first closing free. No card required.</p>
            </div>
            <Link href="/dashboard" className="action small">Open dashboard</Link>
          </div>
        </aside>
      )}
      {signOutError && (
        <p className="wrapper error" role="alert">
          {signOutError}
        </p>
      )}
      {signingOut ? (
        <main className="tool-panel" role="status">
          Signing out…
        </main>
      ) : (
        children
      )}
      {!open && !signingOut && (home || path === "/for-agents") && (
        <StickyTrial key={path} page={home ? "/" : "/for-agents"} />
      )}
    </>
  );
}
