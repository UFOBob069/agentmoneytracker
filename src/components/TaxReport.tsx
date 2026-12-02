"use client";
import NumberField from "./NumberField";
import { useState } from "react";
import { collection, query, where, getDocs } from "firebase/firestore";
import { db } from "../firebase";
import { saveCsv } from "../lib/ledger";
type Deal = {
  closeDate?: string;
  address?: string;
  agentCommission?: number;
  grossIncome?: number;
  companySplit?: number;
  royaltyUsed?: number;
  transactionFee?: number;
  referralFee?: number;
};
type Expense = {
  date?: string;
  category?: string;
  amount?: number;
  notes?: unknown;
};
const periods = [
  ["Jan–Mar", "01-01", "03-31"],
  ["Apr–May", "04-01", "05-31"],
  ["Jun–Aug", "06-01", "08-31"],
  ["Sep–Dec", "09-01", "12-31"],
];
const groups: Record<string, string> = {
  Marketing: "Advertising",
  "Listing photography": "Advertising or other expense · review",
  Signs: "Advertising or supplies · review",
  "E&O insurance": "Insurance (other than health)",
  Supplies: "Supplies",
  Meals: "Meals · review eligibility and deductible share",
  Automotive: "Car and truck · review actual costs vs mileage",
  Mileage: "Historical mileage entry · reconcile with trip log",
  Staging: "Listing costs · review",
  "MLS dues": "Dues and subscriptions · review",
  "Board dues": "Dues and subscriptions · review",
};
const usd = (value: number) =>
  value.toLocaleString("en-US", { style: "currency", currency: "USD" });
export default function TaxReport({
  uid,
  deals,
  expenses,
  defaultRate,
}: {
  uid: string;
  deals: Deal[];
  expenses: Expense[];
  defaultRate?: number;
}) {
  const now = new Date(),
    [year, setYear] = useState(String(now.getFullYear())),
    [period, setPeriod] = useState(
      [3, 5, 8, 12].findIndex((m) => now.getMonth() + 1 <= m),
    ),
    [rate, setRate] = useState(String(defaultRate ?? 25)),
    [busy, setBusy] = useState(false),
    [issue, setIssue] = useState("");
  const range = periods[period],
    start = year + "-" + range[1],
    end = year + "-" + range[2];
  const within = (s: string | undefined) => !!s && s >= start && s <= end;
  const income = deals
      .filter((d) => within(d.closeDate))
      .reduce((n, d) => n + Number(d.grossIncome ?? 0), 0),
    spent = expenses
      .filter((e) => within(e.date))
      .reduce((n, e) => n + Number(e.amount ?? 0), 0);
  const validYear = /^\d{4}$/.test(year),
    validRate =
      rate.trim() !== "" &&
      Number.isFinite(+rate) &&
      +rate >= 0 &&
      +rate <= 100;
  async function download() {
    setBusy(true);
    setIssue("");
    try {
      const trips = await getDocs(
        query(collection(db, "mileage"), where("userId", "==", uid)),
      );
      const rows: {
        date: string;
        group: string;
        category: string;
        amount: number;
        memo: string;
      }[] = [];
      const add = (
        date: string,
        group: string,
        category: string,
        amount: number | undefined,
        memo: string,
      ) => {
        if (amount != null && Number.isFinite(Number(amount)))
          rows.push({ date, group, category, amount: Number(amount), memo });
      };
      for (const d of deals.filter((d) =>
        d.closeDate?.startsWith(year + "-"),
      )) {
        const day = d.closeDate!,
          address = d.address || "";
        add(
          day,
          "Gross receipts · reconcile with brokerage statement",
          "Gross commission",
          d.agentCommission,
          address,
        );
        if (d.agentCommission == null)
          add(
            day,
            "Review legacy closing · income after fees",
            "Brokerage net",
            d.grossIncome,
            address,
          );
        for (const [label, value] of [
          ["Brokerage split", d.companySplit],
          ["Royalty", d.royaltyUsed],
          ["Referral fee", d.referralFee],
          ["Transaction fee", d.transactionFee],
        ] as const) {
          if (value)
            add(
              day,
              "Commissions and fees · reconcile with reported gross",
              label,
              value,
              address,
            );
        }
      }
      for (const e of expenses.filter((e) => e.date?.startsWith(year + "-")))
        add(
          e.date!,
          groups[e.category || ""] || "Other expenses · review",
          e.category || "Uncategorized",
          e.amount,
          String(e.notes || ""),
        );
      for (const t of trips.docs) {
        const r = t.data();
        if (String(r.date).startsWith(year + "-"))
          add(
            r.date,
            "Mileage memo · choose mileage or eligible actual costs",
            "Business driving",
            r.totalCost,
            String(r.miles ?? 0) + " miles",
          );
      }
      if (!rows.length) {
        setIssue("No records found for that year.");
        return;
      }
      saveCsv(
        rows.sort((a, b) => a.date.localeCompare(b.date)),
        [
          ["date", "Date"],
          ["group", "Schedule C worksheet group"],
          ["category", "Source category"],
          ["amount", "Recorded amount (USD)"],
          ["memo", "Detail"],
        ],
        "schedule-c-worksheet-" + year + ".csv",
      );
    } catch {
      setIssue("Could not load the complete worksheet. Please retry.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="workspace-panel p-6 mb-6">
      <h2>Quarterly tax reserve</h2>
      <p>
        Estimate a reserve from recorded closing income after brokerage fees and
        your cash expenses.
      </p>
      <div className="tool-fields">
        <label>
          Tax year
          <input
            type="number"
            min="2000"
            max="2100"
            value={year}
            onChange={(e) => setYear(e.target.value)}
          />
        </label>
        <label>
          Estimated tax period
          <select value={period} onChange={(e) => setPeriod(+e.target.value)}>
            {periods.map(([label], i) => (
              <option key={label} value={i}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Reserve rate (%)
          <NumberField
            min="0"
            max="100"
            step="any"
            value={rate}
            onValueChange={value => setRate(value)}
          />
        </label>
      </div>
      <p>
        Income {usd(income)} · Cash expenses {usd(spent)}
      </p>
      <p className="result">
        Estimated reserve{" "}
        <strong>
          {validRate && validYear
            ? usd((Math.max(0, income - spent) * Number(rate)) / 100)
            : "Enter a valid year and rate"}
        </strong>
      </p>
      <p>
        Your household income, eligible deductions, withholding and payments
        determine what you owe. The worksheet includes recorded amounts for your
        preparer to review.{" "}
        <a
          className="text-action"
          href="https://www.irs.gov/businesses/small-businesses-self-employed/estimated-taxes"
        >
          IRS estimated taxes
        </a>
      </p>
      <button
        type="button"
        className="secondary"
        disabled={busy || !validYear}
        onClick={download}
      >
        {busy ? "Preparing worksheet…" : "Download annual Schedule C worksheet"}
      </button>
      {issue && <p role="status">{issue}</p>}
    </section>
  );
}
