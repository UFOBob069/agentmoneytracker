export function csvRows(input: string) {
  const rows: string[][] = [];
  let row: string[] = [],
    field = "",
    quoted = false,
    closed = false;
  const source = input.replace(/^\uFEFF/, "");
  function finishRow() {
    row.push(field.trim());
    if (row.some(Boolean)) rows.push(row);
    row = [];
    field = "";
    closed = false;
  }
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (quoted) {
      if (c !== '"') {
        field += c;
        continue;
      }
      if (source[i + 1] === '"') {
        field += '"';
        i++;
        continue;
      }
      quoted = false;
      closed = true;
      continue;
    }
    if (c === ",") {
      row.push(field.trim());
      field = "";
      closed = false;
      continue;
    }
    if (c === "\r" || c === "\n") {
      if (c === "\r" && source[i + 1] === "\n") i++;
      finishRow();
      continue;
    }
    if (closed && c.trim())
      throw Error("Unexpected text following a quoted field.");
    if (c === '"') {
      if (field || closed) throw Error("Unexpected quote in CSV.");
      quoted = true;
      continue;
    }
    field += c;
  }
  if (quoted) throw Error("Unclosed quotation mark in CSV.");
  finishRow();
  return rows;
}
export function parseExpenseCsv(input: string) {
  const rows = csvRows(input);
  const headers = rows.shift()?.map((h) => h.toLowerCase()) ?? [];
  const amountIndex = headers.includes("cash expense")
    ? headers.indexOf("cash expense")
    : headers.indexOf("amount");
  if (
    amountIndex < 0 ||
    !["date", "category"].every((h) => headers.includes(h))
  )
    throw Error("Include Date, Category and Amount (or Cash expense) columns.");
  if (rows.length > 250) throw Error("Import up to 250 rows per file.");
  let mileage = 0;
  const records = rows.flatMap((cells, i) => {
    const get = (key: string) => cells[headers.indexOf(key)] ?? "";
    const type = get("record type").toLowerCase();
    if (type === "mileage" || get("category").toLowerCase() === "mileage") {
      mileage++;
      return [];
    }
    const date = get("date"),
      parsed = new Date(date + "T00:00:00Z"),
      category = get("category"),
      raw = cells[amountIndex] ?? "";
    if (
      cells.length !== headers.length ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !Number.isFinite(parsed.getTime()) ||
      parsed.toISOString().slice(0, 10) !== date ||
      !category ||
      category.length > 80 ||
      !/^\d+(\.\d{1,2})?$/.test(raw) ||
      !Number.isSafeInteger(Math.round(Number(raw) * 100))
    )
      throw Error(
        "Check the date, category, and amount on row " +
          (i + 2) +
          ". Use YYYY-MM-DD and a positive dollar amount.",
      );
    return [
      {
        date,
        category,
        amount: Number(raw),
        notes: get("notes"),
        deal: get("deal"),
      },
    ];
  });
  if (!records.length) throw Error("The file contains no cash expense rows.");
  return { records, mileage };
}
