import { GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { auth } from "./firebaseAuth";

export function continueWithGoogle(chooseAccount = false) {
  const provider = new GoogleAuthProvider();
  if (chooseAccount) provider.setCustomParameters({ prompt: "select_account" });
  return signInWithPopup(auth, provider);
}

const passwordFailure = {
  reason: "invalid_credentials",
  message:
    "That email and password didn’t work. If you signed up with Google, choose Continue with Google above. For an email account, try Forgot password.",
};

const failures: Record<string, { reason: string; message: string }> = {
  "auth/popup-blocked": {
    reason: "popup_blocked",
    message:
      "Your browser blocked the Google window. Allow pop-ups for this site and try again.",
  },
  "auth/popup-closed-by-user": {
    reason: "popup_closed",
    message:
      "The Google window closed before sign-in finished. Please try again.",
  },
  "auth/network-request-failed": {
    reason: "network_error",
    message:
      "We couldn’t reach the sign-in service. Check your connection and try again.",
  },
  "auth/unauthorized-domain": {
    reason: "unauthorized_domain",
    message: "Google sign-in is unavailable on this domain.",
  },
  "auth/email-already-in-use": {
    reason: "existing_account",
    message: "This email already has an account. Sign in below to continue.",
  },
  "auth/weak-password": {
    reason: "weak_password",
    message: "Choose a password with at least six characters.",
  },
  "auth/too-many-requests": {
    reason: "rate_limited",
    message:
      "Too many sign-in attempts. Wait a few minutes before trying again.",
  },
  "auth/invalid-email": {
    reason: "invalid_email",
    message: "Check the spelling of your email address.",
  },
};

export function signInFailure(
  error: unknown,
  method: "email" | "google",
  signup = false,
) {
  const code = (error as { code?: string } | null)?.code || "";
  // Keep the same response regardless of whether the email exists or which provider it uses.
  if (
    !signup &&
    method === "email" &&
    [
      "auth/invalid-credential",
      "auth/invalid-login-credentials",
      "auth/wrong-password",
      "auth/user-not-found",
    ].includes(code)
  )
    return passwordFailure;
  return (
    failures[code] ?? {
      reason: "auth_error",
      message:
        method === "google"
          ? "Google sign-in didn’t finish. Reopen the account chooser and try again."
          : signup
            ? "We couldn’t create your account. Check your details and try again."
            : "We couldn’t sign you in. If you joined with Google, choose Continue with Google above.",
    }
  );
}
