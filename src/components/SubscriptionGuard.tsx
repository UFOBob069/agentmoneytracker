"use client";
import { createContext, useContext, useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useSubscription } from "../hooks/useSubscription";
import FreeWorkspace from "./FreeWorkspace";
import WorkspacePreview from "./WorkspacePreview";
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
    if (!loading && !error && !user) {
      router.replace(
        "/signin?next=" +
          encodeURIComponent(path + location.search + location.hash),
      );
    }
  }, [user, loading, error, router, path]);
  if (error && !allowed)
    return (
      <main className="tool-panel" role="alert">
        <p>{error}</p><button type="button" className="secondary" onClick={state.retry}>Check again</button>
      </main>
    );
  if (user && !loading && !allowed && (path === "/dashboard" || path === "/deals") && (!state.subscription?.status || state.subscription.status === "canceled")) {
    return <FreeWorkspace key={user.uid} user={user} />;
  }
  if (user && !loading && !allowed)
    return <WorkspacePreview destination={path + location.search + location.hash} returning={!!state.subscription?.status} />;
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
