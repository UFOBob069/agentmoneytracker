import Link from "next/link";
import { returnPath } from "../lib/offer";

const previews = {
  "/dashboard": {
    name: "Dashboard",
    title: "Know what’s left between closings.",
    benefit: "See your commissions, business spending and tax reserve together before you decide what you can pay yourself.",
    example: "Monthly cash snapshot",
    rows: [["Commission after split", "$8,000"], ["Expenses and tax reserve", "−$2,750"], ["Available after set-asides", "$5,250"]],
  },
  "/deals": {
    name: "Deals",
    title: "Know what one closing puts in your pocket.",
    benefit: "Enter a sale once. See how your brokerage split, fees and tax reserve change the check you take home.",
    example: "$400,000 sale at 2.5% commission",
    rows: [["Gross commission", "$10,000"], ["Brokerage share and fees", "−$2,200"], ["Before tax reserve", "$7,800"]],
  },
  "/expenses": {
    name: "Expenses",
    title: "See what each listing costs you.",
    benefit: "Keep photography, signs and other listing costs with the deal they belong to. Save the receipt while you still have it.",
    example: "Listing preparation",
    rows: [["Photography", "$225"], ["Yard sign", "$60"], ["Total listing expenses", "$285"]],
  },
  "/mileage": {
    name: "Mileage",
    title: "Give every business mile a record.",
    benefit: "Log where you drove and why. When tax time comes, export your trips without reconstructing a year of showings.",
    example: "A Saturday of showings",
    rows: [["Office to first showing", "12 mi"], ["Return to office", "12 mi"], ["Business miles logged", "24 mi"]],
  },
};

export default function WorkspacePreview({ destination, returning }: { destination: string; returning: boolean }) {
  const next = returnPath(destination);
  const page = new URL(next, "https://www.agentmoneytracker.com").pathname;
  const preview = Object.hasOwn(previews, page) ? previews[page as keyof typeof previews] : previews["/dashboard"];
  return (
    <main className="wrapper workspace-preview">
      <div>
        <p className="eyebrow">{preview.name} preview</p>
        <h1>{preview.title}</h1>
        <p>{preview.benefit}</p>
        <Link className="action" href={returning ? "/settings#billing" : "/signup?plan=monthly&next=" + encodeURIComponent(next)}>
          {returning ? "Manage my subscription" : "Start my free trial"}
        </Link>
        {!returning && <small>You’re signed in. Choose your plan at checkout.</small>}
      </div>
      <figure>
        <figcaption><small>Example</small>{preview.example}</figcaption>
        <dl>{preview.rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      </figure>
    </main>
  );
}
