export default function robots() {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: "https://www.agentmoneytracker.com/sitemap.xml",
  };
}
