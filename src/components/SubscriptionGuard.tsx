"use client";
import { createContext, useContext, useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useSubscription } from "../hooks/useSubscription";
import type { User } from "firebase/auth";
const WorkspaceUser = createContext<User | null>(null);
export function useWorkspaceUser() {
  const user = useContext(WorkspaceUser);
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
  const { user, active, loading, error } = useSubscription();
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
        {error}
      </main>
    );
  if (!allowed || !user)
    return (
      <main className="tool-panel" role="status">
        Checking account access…
      </main>
    );
  return (
    <WorkspaceUser.Provider key={user.uid} value={user}>
      {children}
    </WorkspaceUser.Provider>
  );
}
