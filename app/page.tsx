"use client";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import AuthForm from "../components/AuthForm";
import CartPanel from "../components/CartPanel";
import ChatPanel from "../components/ChatPanel";
import "./genie.css";

const KEY = "genie_token";
const CHANGED = "genie-token-changed";

type Profile = { email: string; diet: string; allergens: string[]; city: string };

// The ticket lives in the browser's storage. These three helpers read it, save it,
// and tell React when it changes (in this tab or in another tab).
function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGED, onChange);
  };
}

function readToken(): string | null | undefined {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function saveToken(token: string | null) {
  try {
    if (token) localStorage.setItem(KEY, token);
    else localStorage.removeItem(KEY);
  } catch {}
  window.dispatchEvent(new Event(CHANGED));
}

export default function Home() {
  // on the server we don't know the ticket yet: undefined means "still loading"
  const token = useSyncExternalStore(subscribe, readToken, () => undefined);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [cartVersion, setCartVersion] = useState(0);

  const logout = useCallback(() => {
    saveToken(null);
    setProfile(null);
  }, []);

  // load the profile; a bad or old ticket logs us out
  useEffect(() => {
    if (!token) return;
    fetch("/api/profile", { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then(setProfile)
      .catch(logout);
  }, [token, logout]);

  const refreshCart = useCallback(() => setCartVersion((v) => v + 1), []);

  if (token === undefined) return null;
  if (!token) return <main className="page"><AuthForm onToken={saveToken} /></main>;

  return (
    <main className="page">
      <header className="top">
        <strong>Twiggy Genie</strong>
        <span className="muted">
          {profile ? `${profile.diet} · ${profile.city}${profile.allergens.length ? " · no " + profile.allergens.join(", ") : ""}` : ""}
        </span>
        <button className="link" onClick={logout}>Log out</button>
      </header>
      <div className="grid">
        <ChatPanel token={token} onDone={refreshCart} />
        <CartPanel token={token} version={cartVersion} />
      </div>
    </main>
  );
}