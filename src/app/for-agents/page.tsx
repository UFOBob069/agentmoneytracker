import Image from "next/image";
import Link from "next/link";
export const metadata = {
  title: "Expense and commission planning for real estate agents",
  description:
    "Follow a closing from commission estimate to a plan for the bills before your next deal.",
  alternates: { canonical: "/for-agents" },
};
export default function Agents() {
  return (
    <main className="tool-panel">
      <h1>A closing is a payday. It also funds the next one.</h1>
      <p>
        Start with the amount on your closing statement. Separate your brokerage
        share, transaction fees, and estimated tax reserve to see what you can
        plan with.
      </p>
      <Image
        src="/park-avenue.webp"
        width={768}
        height={512}
        alt="Illustration of a craftsman house with a front porch"
        className="agent-illustration"
      />
      <h2>Before the closing</h2>
      <p>
        Model a deal at your own split. If you’re approaching a brokerage cap,
        enter the amount remaining to see how this check changes.
      </p>
      <Link className="text-action" href="/commission-calculator">
        Calculate my take-home
      </Link>
      <h2 className="mt-8">Between closings</h2>
      <p>
        Log your marketing, software, and other expenses as you go. Use your
        next expected closing date to compare upcoming bills with available
        cash. Keep business miles separate from cash spending.
      </p>
      <Link className="text-action" href="/agent-expense-worksheet">
        Open the expense worksheet →
      </Link>
      <div className="actions">
        <Link className="action" href="/signup">
          Start my free trial
        </Link>
      </div>
    </main>
  );
}
