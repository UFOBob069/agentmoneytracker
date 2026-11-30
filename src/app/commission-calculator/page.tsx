import ClosingCalculator from "../../components/ClosingCalculator";
export const metadata = {
  title: "Real estate commission split and cap calculator",
  description:
    "Calculate take-home pay after a brokerage split, remaining cap, transaction fees and a tax reserve.",
  alternates: { canonical: "/commission-calculator" },
};
export default function Calculator() {
  return (
    <main className="tool-panel">
      <h1>Commission split calculator</h1>
      <p>
        Estimate one closing using your own agreement. Leave the cap blank for
        an uncapped split.
      </p>
      <ClosingCalculator />
      <h2>When a closing crosses your cap</h2>
      <p>
        On $12,000 gross commission, a 20% brokerage share would be $2,400. If
        only $800 remains before your cap, enter $800 above. The remaining
        $1,600 stays with you before fees and reserves.
      </p>
    </main>
  );
}
