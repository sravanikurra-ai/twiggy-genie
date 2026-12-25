"use client";
import { useState } from "react";
import { ALLERGENS, CITIES, DIETS } from "../lib/profile";

// Sign-up and log-in in one box. On success we hand the ticket (token) to the page.
export default function AuthForm({ onToken }: { onToken: (token: string) => void }) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [diet, setDiet] = useState("veg");
  const [city, setCity] = useState("Bengaluru");
  const [allergens, setAllergens] = useState<string[]>([]);
  const [budget, setBudget] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function toggleAllergen(name: string) {
    setAllergens((now) => (now.includes(name) ? now.filter((a) => a !== name) : [...now, name]));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const body =
      mode === "login"
        ? { email, password }
        : { email, password, diet, city, allergens, budget: budget ? Number(budget) : undefined };
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error ?? "Something went wrong");
      else onToken(data.token);
    } catch {
      setError("Could not reach the server");
    }
    setBusy(false);
  }

  return (
    <form className="card auth" onSubmit={submit}>
      <h1>Twiggy Genie</h1>
      <p className="muted">{mode === "login" ? "Log in to order food." : "Make an account."}</p>

      <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
      <label>Password (8 or more letters)
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
      </label>

      {mode === "signup" && (
        <>
          <label>Diet
            <select value={diet} onChange={(e) => setDiet(e.target.value)}>
              {DIETS.map((d) => <option key={d}>{d}</option>)}
            </select>
          </label>
          <label>City
            <select value={city} onChange={(e) => setCity(e.target.value)}>
              {CITIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <fieldset>
            <legend>Allergies</legend>
            {ALLERGENS.map((a) => (
              <label key={a} className="check">
                <input type="checkbox" checked={allergens.includes(a)} onChange={() => toggleAllergen(a)} /> {a}
              </label>
            ))}
          </fieldset>
          <label>Budget in ₹ (optional)
            <input type="number" min="1" value={budget} onChange={(e) => setBudget(e.target.value)} />
          </label>
        </>
      )}

      {error && <p className="error">{error}</p>}
      <button type="submit" disabled={busy}>{busy ? "Please wait..." : mode === "login" ? "Log in" : "Sign up"}</button>
      <button type="button" className="link" onClick={() => setMode(mode === "login" ? "signup" : "login")}>
        {mode === "login" ? "New here? Sign up" : "Have an account? Log in"}
      </button>
    </form>
  );
}