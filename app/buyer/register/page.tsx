"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Loader2, Mail, UserRound } from "lucide-react";
import { createClient } from "../../../lib/firebase/client";

export default function BuyerRegisterPage() {
  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (password.length < 8) {
      setError("Password kam se kam 8 characters ka hona chahiye.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Password aur confirm password match nahi karte.");
      return;
    }

    setBusy(true);
    try {
      const firebase = createClient();
      const { data, error: signUpError } = await firebase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: {
          data: {
            role: "buyer",
            full_name: fullName.trim(),
            mobile: mobile.trim(),
          },
        },
      });

      if (signUpError) throw new Error(signUpError.message);
      if (!data?.user) throw new Error("Buyer account create nahi ho paya. Dobara try karein.");

      const { error: signOutError } = await firebase.auth.signOut();
      if (signOutError) throw new Error(signOutError.message);

      setSuccess("Buyer account ban gaya. Email verify karke apne email aur password se login karein.");
      setFullName("");
      setMobile("");
      setEmail("");
      setPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Account create nahi ho paya.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <img src="/logo.jpg" alt="Grow Digital India Pro" className="mx-auto mb-3 h-16 w-16 object-contain" />
          <h1 className="text-2xl font-bold text-slate-900">Create your buyer account</h1>
          <p className="mt-2 text-sm text-slate-500">Discover businesses and manage your enquiries in one place.</p>
        </div>

        <form onSubmit={submit} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-900/5 sm:p-8">
          <label className="mb-4 grid gap-2 text-sm font-semibold text-slate-700">
            Full name
            <span className="relative">
              <UserRound size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input required autoComplete="name" value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Your name" className="w-full rounded-xl border border-slate-300 py-3 pl-10 pr-3 font-normal outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100" />
            </span>
          </label>

          <label className="mb-4 grid gap-2 text-sm font-semibold text-slate-700">
            Mobile number <span className="font-normal text-slate-400">(optional)</span>
            <input type="tel" autoComplete="tel" value={mobile} onChange={(event) => setMobile(event.target.value)} placeholder="Your contact number" className="w-full rounded-xl border border-slate-300 px-3 py-3 font-normal outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100" />
          </label>

          <label className="mb-4 grid gap-2 text-sm font-semibold text-slate-700">
            Email address
            <span className="relative">
              <Mail size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" className="w-full rounded-xl border border-slate-300 py-3 pl-10 pr-3 font-normal outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100" />
            </span>
          </label>

          <label className="mb-4 grid gap-2 text-sm font-semibold text-slate-700">
            Password
            <input required type="password" minLength={8} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" className="w-full rounded-xl border border-slate-300 px-3 py-3 font-normal outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100" />
          </label>

          <label className="grid gap-2 text-sm font-semibold text-slate-700">
            Confirm password
            <input required type="password" minLength={8} autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Re-enter your password" className="w-full rounded-xl border border-slate-300 px-3 py-3 font-normal outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100" />
          </label>

          {error && <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          {success && <p role="status" className="mt-4 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800">{success}</p>}

          <button disabled={busy} className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-3.5 font-bold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60">
            {busy ? <><Loader2 size={18} className="animate-spin" /> Creating account...</> : <>Create buyer account <ArrowRight size={17} /></>}
          </button>

          <p className="mt-5 text-center text-sm text-slate-500">
            Already have an account? <Link href="/login" className="font-semibold text-blue-700 no-underline hover:text-blue-900">Login</Link>
          </p>
        </form>

        <Link href="/" className="mx-auto mt-5 flex w-fit items-center gap-2 text-sm font-semibold text-slate-600 no-underline hover:text-blue-700">
          <ArrowLeft size={15} /> Back to home
        </Link>
      </div>
    </main>
  );
}
