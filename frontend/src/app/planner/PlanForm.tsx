"use client";
import { useState, type FormEvent } from "react";

export default function PlanForm() {
  const [busy, setBusy] = useState(false);
  const [plan, setPlan] = useState("");
  const [error, setError] = useState("");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const input = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    setPlan("");
    try {
      const response = await fetch("/api/plan", {
        method: "POST", headers: {
          Authorization: "Bearer " + input.get("code"),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ goal: input.get("goal") }),
      });
      const result = await response.json();
      if (response.ok) setPlan(result.plan);
      else setError(result.error || "Could not generate a plan.");
    } catch {
      setError("Connection interrupted. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="schedule-grid">
    <form className="schedule-inputs" onSubmit={submit} method="post">
      <label>Goal
        <textarea className="input" rows={5} name="goal" required maxLength={1200}
          placeholder="Combine two job feeds into a daily tracker without duplicates." />
      </label>
      <label>Planner access code
        <input className="input" type="password" name="code" autoComplete="off" required placeholder="Owner access code" />
      </label>
      <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Drafting…" : "Generate plan"}</button>
    </form>
    <section className="schedule-output" aria-live="polite">
      {error ? <p role="alert">{error}</p> : <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{plan || "Your workflow will appear here."}</p>}
    </section>
  </div>;
}
