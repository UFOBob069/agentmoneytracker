"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { User } from "firebase/auth";
import { reportAdsReceipts } from "../lib/adsConversions";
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
function useSubscriptionState() {
  const [attempt, setAttempt] = useState(0);
  const [user, setUser] = useState<User | null>(null),
    [subscription, setSubscription] = useState<UserSubscription | null>(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  useEffect(() => {
    let stop: (() => void) | undefined;
    let timer: ReturnType<typeof setTimeout>;
    let generation = 0;
    function fail() {
      setError("We couldn’t reach the subscription service. Please try again.");
      setLoading(false);
    }
    function show(data: Record<string, unknown> | null | undefined) {
      reportAdsReceipts(data);
      const interval = data?.planType;
      setSubscription(
        data
          ? ({
              ...data,
              planType:
                interval === "year"
                  ? "yearly"
                  : interval === "month"
                    ? "monthly"
                    : interval,
              currentPeriodEnd: asDate(data.currentPeriodEnd),
              trialEnd: asDate(data.trialEnd),
            } as UserSubscription)
          : null,
      );
      setError("");
      setLoading(false);
    }
    setLoading(true);
    setError("");
    timer = setTimeout(fail, 10000);
    let disposed = false;
    let off: (() => void) | undefined;
    async function listen() {
      const { auth, onAuthStateChanged } = await import("../lib/firebaseAuth");
      if (disposed) return;
      off = onAuthStateChanged(auth, (account) => {
        const current = ++generation;
        stop?.();
        clearTimeout(timer);
        setUser(account);
        setSubscription(null);
        setError("");
        setLoading(!!account);
        if (!account) return;
        let resolved = false,
          fallbackStarted = false;
        async function fallback() {
          if (!account || resolved || fallbackStarted || generation !== current)
            return;
          fallbackStarted = true;
          clearTimeout(timer);
          timer = setTimeout(() => {
            if (generation === current && !resolved) fail();
          }, 7000);
          try {
            const response = await fetch("/api/billing/status", {
              cache: "no-store",
              headers: {
                Authorization: "Bearer " + (await account.getIdToken()),
              },
              signal: AbortSignal.timeout(6500),
            });
            if (!response.ok) throw Error();
            const data = await response.json();
            if (generation === current && !resolved) {
              clearTimeout(timer);
              show(data);
            }
          } catch {
            if (generation === current && !resolved) {
              clearTimeout(timer);
              fail();
            }
          }
        }
        timer = setTimeout(fallback, 3500);
        async function watchSubscription() {
          const [{ db }, { doc, onSnapshot }] = await Promise.all([
            import("../firebase"), import("firebase/firestore"),
          ]);
          if (!account || current !== generation) return;
          stop = onSnapshot(
            doc(db, "userSubscriptions", account.uid),
            { includeMetadataChanges: true },
            (snap) => {
              if (current !== generation || snap.metadata.fromCache) return;
              resolved = true;
              clearTimeout(timer);
              show(snap.data());
            },
            () => {
              resolved = false;
              fallbackStarted = false;
              void fallback();
            },
          );
        }
        void watchSubscription().catch(fallback);
      });
    }
    void listen().catch(() => { if (!disposed) fail(); });
    return () => {
      disposed = true;
      generation++;
      clearTimeout(timer);
      off?.();
      stop?.();
    };
  }, [attempt]);
  const active =
    subscription?.status === "active" || subscription?.status === "trialing";
  return {
    user,
    subscription,
    active,
    retry: () => setAttempt((n) => n + 1),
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

const Subscription = createContext<ReturnType<typeof useSubscriptionState> | null>(null);

export function SubscriptionProvider({ children }: { children: ReactNode }) {
  const state = useSubscriptionState();
  return <Subscription.Provider value={state}>{children}</Subscription.Provider>;
}

export function useSubscription() {
  const state = useContext(Subscription);
  if (!state) throw Error("Subscription provider is required.");
  return state;
}
