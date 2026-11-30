"use client";
import { useEffect } from "react";
import Link from "next/link";
import { useSubscription } from "../../../hooks/useSubscription";
import { returnPath } from "../../../lib/offer";
import { useRouter } from "next/navigation";
export default function Complete() {
  const { user, active, loading, error } = useSubscription();
  const router = useRouter();
  useEffect(() => {
    if (active)
      router.replace(
        returnPath(new URLSearchParams(location.search).get("next")),
      );
  }, [active, router]);
  return (
    <main className="auth-panel">
      <h1>Opening your workspace</h1>
      <p role="status">
        {error ||
          "Waiting for your subscription confirmation from Stripe. This page updates automatically."}
      </p>
      {!user && !loading && typeof window !== "undefined" && (
        <Link
          href={
            "/signin?next=" +
            encodeURIComponent(
              returnPath(
                new URLSearchParams(window.location.search).get("next"),
              ),
            )
          }
        >
          Sign in to your account
        </Link>
      )}
      <p>
        <a href="mailto:support@agentmoneytracker.com">Contact support</a>
      </p>
    </main>
  );
}
