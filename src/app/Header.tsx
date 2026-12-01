"use client";
import HomeNavigation from "../components/HomeNavigation";
import StickyTrial from "../components/StickyTrial";
import { flushSync } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { auth } from "../firebase";

export default function Header({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  const path = usePathname();
  useEffect(() => onAuthStateChanged(auth, setUser), []);
  useEffect(() => setOpen(false), [path]);
  const home = path === "/";
  const trialButton = <Link className="action small header-trial" href="/signup">Start my free trial</Link>;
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
      ]
    : home
      ? [["For real estate agents", "/for-agents"]]
      : [
          ["Calculator", "/commission-calculator"],
          ["For real estate agents", "/for-agents"],
          ["Pricing", "/#pricing"],
        ];
  return (
    <>
      <header className={home ? "brand-header home-header" : "brand-header"}>
        <div className="nav-inner">
          <Link className="wordmark" href={user ? "/dashboard" : "/"}>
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
            {user ? (
              <button
                onClick={async () => {
                  setSignOutError("");
                  flushSync(() => setSigningOut(true));
                  try {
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
            ) : (
              <>
                <Link href="/signin">Sign in</Link>
                {!home && (
                  <Link className="action small" href="/signup">
                    Start my free trial
                  </Link>
                )}
              </>
            )}
          </nav>
        </div>
        {home && <HomeNavigation />}
      </header>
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
