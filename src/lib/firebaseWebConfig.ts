export const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  measurementId: "G-XKP9S9CNKJ",
};

// Google authorizes this callback on the canonical production host. Other hosts
// keep the configured Firebase domain, including preview deployments and local QA.
export function webConfigForHost(hostname: string) {
  return hostname === "www.agentmoneytracker.com"
    ? { ...firebaseConfig, authDomain: hostname }
    : firebaseConfig;
}
