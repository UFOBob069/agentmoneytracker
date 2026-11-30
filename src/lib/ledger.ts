export function localDay(date = new Date(), timeZone?: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const field = (key: string) => parts.find((p) => p.type === key)?.value;
  return [field("year"), field("month"), field("day")].join("-");
}
// Effective dates are inclusive. A missing rate requires an explicit user entry.
const mileageRates: [string, string, number][] = [
  ["2022-01-01", "2022-06-30", 0.585],
  ["2022-07-01", "2022-12-31", 0.625],
  ["2023-01-01", "2023-12-31", 0.655],
  ["2024-01-01", "2024-12-31", 0.67],
  ["2025-01-01", "2025-12-31", 0.7],
  ["2026-01-01", "2026-06-30", 0.725],
  ["2026-07-01", "2026-12-31", 0.76],
];
export function mileageRate(day: string) {
  return mileageRates.find(([from, to]) => day >= from && day <= to)?.[2];
}
export type ExportColumn = readonly [string, string];
export function csvText(rows: object[], columns: readonly ExportColumn[]) {
  const escape = (value: unknown) => {
    let text = String(value ?? "");
    if (typeof value === "string" && /^[=+@\-\t\r]/.test(text))
      text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
  };
  const header = columns.map(([, title]) => escape(title)).join(",");
  return [
    header,
    ...rows.map((row) =>
      columns
        .map(([id]) => escape((row as Record<string, unknown>)[id]))
        .join(","),
    ),
  ].join("\r\n");
}
export function saveCsv(
  rows: object[],
  columns: readonly ExportColumn[],
  filename: string,
) {
  const url = URL.createObjectURL(
    new Blob(["\uFEFF", csvText(rows, columns)], {
      type: "text/csv;charset=utf-8",
    }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
