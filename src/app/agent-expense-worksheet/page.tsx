import Link from "next/link";
export const metadata = {
  title: "Free real estate agent expense worksheet",
  description:
    "Download a reusable expense worksheet for brokerage dues, listing marketing, software and other real estate business costs.",
  alternates: { canonical: "/agent-expense-worksheet" },
};
export default function Worksheet() {
  return (
    <main className="tool-panel">
      <h1>Real estate agent expense worksheet</h1>
      <p>
        Use one row per bill. Record its due date and expected amount when
        planning, then enter what you paid and keep a receipt. Group expenses by
        category to see what you need before the next closing.
      </p>
      <a className="action" href="/agent-expense-worksheet.csv" download>
        Download the free CSV ↓
      </a>
      <h2 className="mt-8">What to include</h2>
      <p>
        Start with MLS and brokerage dues, signs and photography for listings,
        software subscriptions, and continuing education. Keep mileage
        deductions in a separate log so they don’t inflate cash spending.
      </p>
      <Link className="text-action" href="/signup?plan=monthly">
        Track expenses in Agent Money Tracker →
      </Link>
    </main>
  );
}
