import { useEffect } from "react";
import "./App.css";
import {
  Show,
  SignInButton,
  SignUpButton,
  UserButton,
  useAuth,
} from "@clerk/react";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3001";

/**
 * Mirrors the signed-in Clerk user into Neon. This makes local development
 * work without a webhook tunnel; in production the Clerk webhook does the same
 * upsert and this call is harmless/idempotent.
 */
function UserSync() {
  const { isSignedIn, getToken } = useAuth();

  useEffect(() => {
    if (!isSignedIn) return;

    let cancelled = false;

    (async () => {
      try {
        const token = await getToken();
        if (!token || cancelled) return;

        await fetch(`${API_URL}/api/auth/sync`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch (error) {
        console.error("Failed to sync user with the backend", error);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isSignedIn, getToken]);

  return null;
}

function App() {
  return (
    <header>
      <UserSync />
      <Show when="signed-out">
        <SignInButton mode="modal" />
        <SignUpButton mode="modal" />
      </Show>
      <Show when="signed-in">
        <UserButton />
      </Show>
    </header>
  );
}

export default App;
