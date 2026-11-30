"use client";
import { createContext, useContext, useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useSubscription } from "../hooks/useSubscription";
const SubscriptionContext = createContext<ReturnType<
  typeof useSubscription
> | null>(null);
export function useWorkspaceSubscription() {
  const state = useContext(SubscriptionContext);
  if (!state) throw Error("Workspace subscription is required.");
  return state;
}
export function useWorkspaceUser() {
  const { user } = useWorkspaceSubscription();
  if (!user) throw Error("Workspace account is required.");
  return user;
}
export default function SubscriptionGuard({
  children,
  accountOnly = false,
}: {
  children: React.ReactNode;
  accountOnly?: boolean;
}) {
  const state = useSubscription();
  const { user, active, loading, error } = state;
  const router = useRouter(),
    path = usePathname();
  const allowed = !!user && (accountOnly || active);
  useEffect(() => {
    if (!loading && !error && !allowed) {
      const link = user ? "/subscription-required" : "/signin";
      router.replace(
        link +
          "?next=" +
          encodeURIComponent(path + location.search + location.hash),
      );
    }
  }, [user, allowed, loading, error, router, path]);
  if (error && !allowed)
    return (
      <main className="tool-panel" role="alert">
        <p>{error}</p><button type="button" className="secondary" onClick={state.retry}>Check again</button>
      </main>
    );
  if (!allowed || !user)
    return (
      <main className="tool-panel" role="status">
        Checking account access…
      </main>
    );
  return (
    <SubscriptionContext.Provider key={user.uid} value={state}>
      {children}
    </SubscriptionContext.Provider>
  );
}
