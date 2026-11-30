import { useEffect, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, db } from "../firebase";
import type { UserSubscription } from "../lib/stripe";
function asDate(value: unknown): Date | undefined {
  if (!value) return;
  const parsed =
    typeof value === "object" &&
    "toDate" in value &&
    typeof value.toDate === "function"
      ? value.toDate()
      : new Date(value as string | number);
  return Number.isFinite(parsed.getTime()) ? parsed : undefined;
}
export function useSubscription() {
  const [user, setUser] = useState<User | null>(null),
    [subscription, setSubscription] = useState<UserSubscription | null>(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  useEffect(() => {
    let stop: (() => void) | undefined;
    const off = onAuthStateChanged(auth, (account) => {
      stop?.();
      setUser(account);
      setSubscription(null);
      setError("");
      setLoading(!!account);
      if (account)
        stop = onSnapshot(
          doc(db, "userSubscriptions", account.uid),
          (snap) => {
            const data = snap.data();
            if (data) {
              const interval = data.planType;
              setSubscription({
                ...data,
                planType:
                  interval === "year"
                    ? "yearly"
                    : interval === "month"
                      ? "monthly"
                      : interval,
                currentPeriodEnd: asDate(data.currentPeriodEnd),
                trialEnd: asDate(data.trialEnd),
              } as UserSubscription);
            } else setSubscription(null);
            setLoading(false);
          },
          () => {
            setError(
              "Your subscription could not be checked. Please refresh to retry.",
            );
            setLoading(false);
          },
        );
    });
    return () => {
      off();
      stop?.();
    };
  }, []);
  const active =
    subscription?.status === "active" || subscription?.status === "trialing";
  return {
    user,
    subscription,
    active,
    loading,
    error,
    isInTrial: () => subscription?.status === "trialing",
    getDaysLeftInTrial: () =>
      Math.max(
        0,
        Math.ceil(
          ((subscription?.trialEnd?.getTime() ?? 0) - Date.now()) / 86400000,
        ),
      ),
    getSubscriptionStatus: () => subscription?.status ?? "No subscription",
  };
}
