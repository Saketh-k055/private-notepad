"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export default function LoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
        cache: "no-store"
      });
      const result = await response.json() as { error?: string };

      if (!response.ok) {
        setError(result.error || "Unable to sign in. Check your credentials.");
        return;
      }

      router.replace("/workspace");
      router.refresh();
    } catch {
      setError("The sign-in request failed. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="login-form" onSubmit={handleSubmit}>
      <label htmlFor="username">Username or email</label>
      <input
        autoComplete="username"
        id="username"
        name="username"
        value={username}
        onChange={(event) => setUsername(event.target.value)}
        placeholder="Enter your username"
        maxLength={120}
        required
      />
      <label htmlFor="password">Password</label>
      <input
        autoComplete="current-password"
        id="password"
        name="password"
        type="password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        placeholder="Enter your password"
        maxLength={256}
        required
      />
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      <button className="login-submit" type="submit" disabled={busy || !username.trim() || !password}>
        <span>{busy ? "Signing in…" : "Sign in to QuietPad"}</span>
        <span aria-hidden="true">↗</span>
      </button>
    </form>
  );
}
