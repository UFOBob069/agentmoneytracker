import { guides } from "./calculators/guides";

export default function sitemap() {
  return [
    "",
    "/for-agents",
    "/pricing",
    "/partners",
    "/privacy",
    "/terms",
    "/commission-calculator",
    ...guides.map((g) => "/calculators/" + g.slug),
    "/agent-expense-worksheet",
  ].map((path) => ({ url: "https://www.agentmoneytracker.com" + path }));
}
