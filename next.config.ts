import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingRoot: __dirname,
  async redirects() {
    return [{
      source: "/",
      has: [
        { type: "query", key: "utm_campaign", value: "july_winner_retest" },
        { type: "query", key: "utm_medium", value: "paid_social" },
      ],
      destination: "/my-commission",
      permanent: false,
    }];
  },
  async rewrites() {
    return [
      { source: "/__/firebase/init.json", destination: "/api/firebase-init" },
      {
        source: "/__/auth/:path*",
        destination: "https://agentmoneytracker.firebaseapp.com/__/auth/:path*",
      },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "randomuser.me",
        port: "",
        pathname: "/api/portraits/**",
      },
    ],
  },
};

export default nextConfig;
