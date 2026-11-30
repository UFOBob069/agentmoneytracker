import Link from "next/link";
import { returnPath } from "../../lib/offer";
export default async function SubscriptionRequired({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const next = returnPath((await searchParams).next ?? null);
  return (
    <main className="auth-panel">
      <h1>Open your agent workspace.</h1>
      <p>
        Start a 30-day trial to save closings, expenses, and mileage. Choose
        $4.97 monthly or $49.99 annually. Payment method required.
      </p>
      <Link
        className="action"
        href={"/signup?next=" + encodeURIComponent(next)}
      >
        Start my free trial
      </Link>
      <p>
        <Link className="text-action" href="/settings#billing">
          Manage existing billing
        </Link>
      </p>
      <Link href={"/signin?next=" + encodeURIComponent(next)}>
        Return to workspace
      </Link>
    </main>
  );
}
