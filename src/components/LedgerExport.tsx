"use client";
import { useState } from "react";
import { Download } from "lucide-react";
import { saveCsv, type ExportColumn } from "../lib/ledger";
export default function LedgerExport({
  rows,
  columns,
  filename,
  dateKey = "date",
}: {
  rows: object[];
  columns: ExportColumn[];
  filename: string;
  dateKey?: string;
}) {
  const [from, setFrom] = useState(""),
    [to, setTo] = useState("");
  return (
    <details className="relative">
      <summary className="secondary cursor-pointer"><Download size={17} aria-hidden="true" />Export CSV</summary>
      <div className="absolute right-0 top-full mt-2 z-10 bg-white border border-rule rounded-xl shadow-lg p-4 min-w-60">
        <div className="tool-fields">
          <label>
            From
            <input
              type="date"
              value={from}
              max={to || undefined}
              onChange={(e) => setFrom(e.target.value)}
            />
          </label>
          <label>
            Through
            <input
              type="date"
              value={to}
              min={from || undefined}
              onChange={(e) => setTo(e.target.value)}
            />
          </label>
        </div>
        <button
          className="action small"
          disabled={!!from && !!to && from > to}
          onClick={() =>
            saveCsv(
              rows.filter((row) => {
                const day = String(
                  (row as Record<string, unknown>)[dateKey] ?? "",
                );
                return (!from || day >= from) && (!to || day <= to);
              }),
              columns,
              filename,
            )
          }
        >
          Download CSV
        </button>
      </div>
    </details>
  );
}
