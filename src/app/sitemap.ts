export default function sitemap() {
  return [
    "",
    "/for-agents",
    "/commission-calculator",
    "/agent-expense-worksheet",
  ].map((path) => ({ url: "https://www.agentmoneytracker.com" + path }));
}
