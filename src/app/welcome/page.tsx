import Link from "next/link";
export default function Welcome() {
  return (
    <main className="tool-panel">
      <h1>Start with one closing or expense.</h1>
      <p>
        Enter a deal to see your take-home, or capture a business expense while
        the receipt is handy.
      </p>
      <div className="actions">
        <Link className="action" href="/deals">
          Estimate my first deal →
        </Link>
        <Link className="secondary" href="/expenses">
          Log an expense
        </Link>
      </div>
      <Link className="text-action" href="/dashboard">
        Open dashboard →
      </Link>
    </main>
  );
}
