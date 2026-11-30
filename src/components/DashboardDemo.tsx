"use client";
import { useState, useEffect } from "react";
import { Banknote, Receipt, TrendingUp, Wallet } from "lucide-react";
import { Metric } from "./Workspace";
import IncomeChart, { sampleMonths } from "./IncomeChart";
const scenes = [
  {
    title: "A January closing",
    description: "A $320,000 sale produces $9,600 in gross commission.",
    volume: 320000,
    commission: 9600,
    takeHome: 5400,
    expenses: 600,
  },
  {
    title: "A month between checks",
    description:
      "February adds $325 in expenses, including MLS dues. No commission comes in.",
    volume: 320000,
    commission: 9600,
    takeHome: 5400,
    expenses: 925,
  },
  {
    title: "The next closing arrives",
    description:
      "The March closing adds $6,975 after the brokerage split, fees and tax reserve.",
    volume: 720000,
    commission: 21600,
    takeHome: 12375,
    expenses: 925,
  },
];
export default function DashboardDemo() {
  const [step, setStep] = useState(0),
    [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(
      () => {
        if (step === 2) setPlaying(false);
        else setStep(step + 1);
      },
      step === 2 ? 6000 : 7000,
    );
    return () => clearTimeout(timer);
  }, [step, playing]);
  const s = scenes[step];
  const usd = (n: number) => "$" + n.toLocaleString("en-US");
  return (
    <section
      className="workspace-panel"
      aria-label="Interactive dashboard demo"
    >
      <p className="eyebrow">Inside the dashboard · Sample data</p>
      <h2>Three months in an agent’s business.</h2>
      <dl className="workspace-metrics">
        <Metric icon={Banknote} label="Closed sales volume" detail="All time">
          {usd(s.volume)}
        </Metric>
        <Metric
          icon={TrendingUp}
          label="Agent commission"
          detail="Gross commission · all time"
        >
          {usd(s.commission)}
        </Metric>
        <Metric
          icon={Wallet}
          label="Take-home"
          detail="After estimated tax reserve"
        >
          {usd(s.takeHome)}
        </Metric>
        <Metric
          icon={Receipt}
          label="Cash expenses"
          detail="Cash spent · all time"
        >
          {usd(s.expenses)}
        </Metric>
      </dl>
      <IncomeChart monthlyNetIncome={sampleMonths.slice(0, step + 1)} />
      <p className="my-4">
        <strong>{s.title}.</strong> {s.description}
      </p>
      <div className="actions">
        <button
          type="button"
          className="action small"
          onClick={() => {
            if (!playing && step === 2) setStep(0);
            setPlaying(!playing);
          }}
        >
          {playing
            ? "Pause demo"
            : step === 2
              ? "Replay demo"
              : "Play 20-second demo"}
        </button>
        <button
          type="button"
          className="text-action"
          onClick={() => {
            setPlaying(false);
            setStep((step + 1) % 3);
          }}
        >
          Next month →
        </button>
      </div>
    </section>
  );
}
