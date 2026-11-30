export const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  measurementId: "G-XKP9S9CNKJ",
};

// Opt in once Google has saved the callback on this exact host. Preview deployments
// and localhost continue to use the project's configured Firebase auth domain.
export function webConfigForHost(hostname: string) {
  const custom = process.env.NEXT_PUBLIC_FIREBASE_CUSTOM_AUTH_DOMAIN;
  return hostname === "www.agentmoneytracker.com" && custom === hostname
    ? { ...firebaseConfig, authDomain: hostname }
    : firebaseConfig;
}
