"use client";
import Script from "next/script";
import { useEffect, useState } from "react";
export default function Analytics() {
  const [enabled, setEnabled] = useState(false);
  useEffect(
    () =>
      setEnabled(
        ["agentmoneytracker.com", "www.agentmoneytracker.com"].includes(
          location.hostname,
        ),
      ),
    [],
  );
  if (!enabled) return null;
  return (
    <Script
      src="https://www.googletagmanager.com/gtag/js?id=G-XKP9S9CNKJ"
      strategy="afterInteractive"
    />
  );
}
