export default function sitemap() {
  return [
    "",
    "/for-agents", "/pricing", "/partners", "/privacy", "/terms",
    "/commission-calculator",
    "/agent-expense-worksheet",
  ].map((path) => ({ url: "https://www.agentmoneytracker.com" + path }));
}
