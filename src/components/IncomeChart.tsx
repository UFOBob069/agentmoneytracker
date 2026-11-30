export const sampleMonths = [
  { month: "January", netIncome: 4800 },
  { month: "February", netIncome: -325 },
  { month: "March", netIncome: 6975 },
];
export default function IncomeChart({
  monthlyNetIncome,
}: {
  monthlyNetIncome: { month: string; netIncome: number }[];
}) {
  return (
    <div className="space-y-4">
      {monthlyNetIncome.map((month) => {
        const maxValue = Math.max(
          ...monthlyNetIncome.map((m) => Math.abs(m.netIncome || 0)),
          1,
        );
        return (
          <div key={month.month} className="flex items-center gap-4">
            <div className="w-20 text-sm font-medium text-muted">
              {month.month}
            </div>
            <div className="flex-1 bg-rule rounded-full h-4 relative">
              <div
                className={`h-4 rounded-full transition-all duration-500 ${
                  (month.netIncome || 0) >= 0 ? "bg-forest" : "bg-danger"
                }`}
                style={{
                  width: `${Math.min((Math.abs(month.netIncome || 0) / maxValue) * 100, 100)}%`,
                }}
              ></div>
            </div>
            <div
              className={`w-24 text-right font-semibold ${
                (month.netIncome || 0) >= 0 ? "text-forest" : "text-danger"
              }`}
            >
              ${(month.netIncome || 0).toLocaleString()}
            </div>
          </div>
        );
      })}
    </div>
  );
}
