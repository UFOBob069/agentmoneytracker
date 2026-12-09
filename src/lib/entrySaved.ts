import { auth } from "./firebaseAuth";
import { track } from "./offer";
export function entrySaved(type: "expense" | "deal" | "mileage", id: string) {
  track("entry_saved", { entry_type: type });
  const user = auth.currentUser;
  if (user)
    void user
      .getIdToken()
      .then((token) =>
        fetch("/api/first-entry", {
          method: "POST",
          keepalive: true,
          headers: {
            Authorization: "Bearer " + token,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ type, id }),
        }),
      )
      .catch(() => {});
}
