import { csvRows } from "./expenseImport";
import type { Details } from "./outreach";

export function parseContacts(csv: string): Details[] {
  const rows = csvRows(csv);
  const headers = rows.shift()?.map((s) => s.toLowerCase()) ?? [];
  if (
    !headers.includes("name") ||
    !headers.includes("email") ||
    new Set(headers).size !== headers.length
  )
    throw Error("Include Name and Email once each.");
  if (!rows.length || rows.length > 20)
    throw Error("Choose a CSV with 1–20 contacts.");
  return rows.map((row, index) => {
    const get = (key: string) => row[headers.indexOf(key)] || "";
    const name = get("name"),
      email = get("email").toLowerCase(),
      intro = get("intro"),
      notes = get("notes"),
      brokerage = get("brokerage");
    if (
      row.length !== headers.length ||
      !name ||
      /[\n\r]/.test(name) ||
      name.length > 80 ||
      intro.length > 350 ||
      notes.length > 2000 ||
      brokerage.length > 120 ||
      email.length > 254 ||
      !/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(email)
    )
      throw Error("Check fields on CSV row " + (index + 2) + ".");
    return { name, email, intro, notes, brokerage, permission: false };
  });
}
