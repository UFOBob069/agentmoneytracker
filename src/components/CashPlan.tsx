"use client";
import NumberField from "./NumberField";
import { useState } from "react";
import { doc, setDoc } from "firebase/firestore";
import { db } from "../firebase";
import { localDay } from "../lib/ledger";
export type Bill = {
  id: string;
  label: string;
  amount: string;
  due: string;
  monthly: boolean;
};
export type PlanData = {
  cash: string;
  closing: string;
  income: string;
  reserve: string;
  bills: Bill[];
};
function dateAt(day: string) {
  return new Date(day + "T12:00:00");
}
export function billsDue(bill: Bill, start: string, end: string) {
  if (!bill.due || !end || end < start) return 0;
  if (!bill.monthly)
    return bill.due >= start && bill.due <= end ? Number(bill.amount) : 0;
  const first = dateAt(bill.due),
    from = dateAt(start),
    through = dateAt(end);
  const month = (d: Date) => d.getFullYear() * 12 + d.getMonth();
  let count = 0;
  for (let m = Math.max(month(first), month(from)); m <= month(through); m++) {
    const last = new Date(Math.floor(m / 12), (m % 12) + 1, 0).getDate();
    const day = localDay(
      new Date(Math.floor(m / 12), m % 12, Math.min(first.getDate(), last), 12),
    );
    if (day >= start && day <= end) count++;
  }
  return count * Number(bill.amount);
}
export default function CashPlan({
  uid,
  saved,
  goal = 0,
}: {
  uid: string;
  saved?: PlanData;
  goal?: number;
}) {
  const [plan, set] = useState<PlanData>(
    saved ?? { cash: "", closing: "", income: "", reserve: "", bills: [] },
  );
  const [status, note] = useState("");
  const today = localDay();
  const due = plan.bills.reduce(
    (n, b) => n + billsDue(b, today, plan.closing),
    0,
  );
  const before = Number(plan.cash) - due;
  const after = before + Number(plan.income) * (1 - Number(plan.reserve) / 100);
  const money = (n: number) =>
    n.toLocaleString("en-US", { style: "currency", currency: "USD" });
  const fields = {
    cash: "Available cash ($)",
    closing: "Expected closing date",
    income: "Expected commission after fees ($)",
    reserve: "Tax reserve (%)",
  };
  function update(next: PlanData) {
    set(next);
    note("");
  }
  return (
    <section className="tool-panel" style={{ maxWidth: "none" }}>
      <h2>Will my cash last until closing?</h2>
      <p>
        Enter bills due through your next closing. Expected income becomes
        available on closing day.
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!plan.closing || plan.closing < today) {
            note("Choose a closing date today or later.");
            return;
          }
          try {
            await setDoc(
              doc(db, "userProfiles", uid),
              { userId: uid, cashPlan: plan },
              { merge: true },
            );
            note("Plan saved.");
          } catch {
            note("Could not save the plan. Please retry.");
          }
        }}
      >
        <div className="tool-fields">
          {(Object.keys(fields) as (keyof typeof fields)[]).map((k) => (
            <label key={k}>
              {fields[k]}
              {k === "closing" ? (
                <input
                  type="date"
                  min={today}
                  required
                  value={plan.closing}
                  onInput={(e) =>
                    update({ ...plan, closing: e.currentTarget.value })
                  }
                  onChange={(e) => update({ ...plan, closing: e.target.value })}
                />
              ) : (
                <NumberField
                  min="0"
                  max={k === "reserve" ? 100 : undefined}
                  required
                  value={plan[k]}
                  onValueChange={(value) => update({ ...plan, [k]: value })}
                />
              )}
            </label>
          ))}
        </div>
        {plan.bills.map((b) => {
          const change = (patch: Partial<Bill>) =>
            update({
              ...plan,
              bills: plan.bills.map((row) =>
                row.id === b.id ? { ...b, ...patch } : row,
              ),
            });
          return (
            <fieldset key={b.id} className="tool-fields">
              <label>
                Bill
                <input
                  required
                  value={b.label}
                  onChange={(e) => change({ label: e.target.value })}
                />
              </label>
              <label>
                Amount ($)
                <NumberField
                  required
                  min="0"
                  step=".01"
                  value={b.amount}
                  onValueChange={(value) => change({ amount: value })}
                />
              </label>
              <label>
                First due
                <input
                  required
                  type="date"
                  value={b.due}
                  onChange={(e) => change({ due: e.target.value })}
                />
              </label>
              <label>
                Frequency
                <select
                  value={b.monthly ? "monthly" : "once"}
                  onChange={(e) =>
                    change({ monthly: e.target.value === "monthly" })
                  }
                >
                  <option value="once">Once</option>
                  <option value="monthly">Monthly</option>
                </select>
              </label>
              <button
                type="button"
                onClick={() =>
                  update({
                    ...plan,
                    bills: plan.bills.filter((row) => row.id !== b.id),
                  })
                }
              >
                Remove bill
              </button>
            </fieldset>
          );
        })}
        <button
          type="button"
          className="secondary"
          onClick={() =>
            update({
              ...plan,
              bills: [
                ...plan.bills,
                {
                  id: crypto.randomUUID(),
                  label: "",
                  amount: "",
                  due: today,
                  monthly: false,
                },
              ],
            })
          }
        >
          Add a bill
        </button>
        {plan.closing && (
          <div className="result">
            <p>
              Bills before closing <b>{money(due)}</b>
            </p>
            <p>
              {before < 0
                ? "Cash shortfall before closing"
                : "Cash remaining before closing"}{" "}
              <b>{money(Math.abs(before))}</b>
            </p>
            <p>
              Estimated cash after closing and reserve <b>{money(after)}</b>
            </p>
            {goal > 0 && (
              <p>
                Emergency fund target {money(goal)} ·{" "}
                {money(Math.max(0, goal - after))} still to fund
              </p>
            )}
          </div>
        )}
        <button className="action small" type="submit">
          Save plan
        </button>
        <span role="status"> {status}</span>
      </form>
    </section>
  );
}
