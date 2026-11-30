"use client";
import { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useSubscription } from "../hooks/useSubscription";
export default function SubscriptionGuard({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, active, loading, error } = useSubscription();
  const router = useRouter(),
    path = usePathname();
  useEffect(() => {
    if (!loading && !error && !active) {
      const link = user ? "/subscription-required" : "/signin";
      router.replace(
        link + "?next=" + encodeURIComponent(path + location.search),
      );
    }
  }, [user, active, loading, error, router, path]);
  if (error)
    return (
      <main className="tool-panel" role="alert">
        {error}
      </main>
    );
  if (!active)
    return (
      <main className="tool-panel" role="status">
        Checking account access…
      </main>
    );
  return <>{children}</>;
}
