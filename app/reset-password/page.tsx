"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "../../lib/firebase/client";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setSuccess("");
    if (password.length < 8) return setError("Password kam se kam 8 characters ka hona chahiye.");
    if (password !== confirm) return setError("Dono password match nahi karte.");
    setBusy(true);
    try {
      const supabase = createClient();
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      setSuccess("Password update ho gaya. Ab naye password se login karein.");
      await supabase.auth.signOut();
      setTimeout(() => router.replace("/login"), 1200);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Password update nahi ho paya. Reset link dobara mangwayein.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 flex items-center justify-center">
      <form onSubmit={submit} className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-7 shadow-sm">
        <h1 className="text-2xl font-bold">Set new password</h1>
        <p className="mt-2 text-sm text-slate-500">Grow Digital India Pro account ka naya password banayein.</p>
        <label className="mt-6 grid gap-2 text-sm font-semibold">New password
          <input required minLength={8} type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} className="rounded-xl border p-3 font-normal" />
        </label>
        <label className="mt-4 grid gap-2 text-sm font-semibold">Confirm new password
          <input required minLength={8} type="password" autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} className="rounded-xl border p-3 font-normal" />
        </label>
        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
        {success && <p className="mt-4 text-sm text-green-700">{success}</p>}
        <button disabled={busy} className="mt-6 w-full rounded-xl bg-blue-700 p-3 font-bold text-white disabled:opacity-50">{busy ? "Updating..." : "Update password"}</button>
      </form>
    </main>
  );
}
