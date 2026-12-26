"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "../../lib/firebase/client";

const categories = [
  "Doctors & Clinics",
  "Home Services",
  "Education & Coaching",
  "Hotels & Restaurants",
  "Automobile Services",
  "Real Estate",
  "Digital Marketing",
  "Beauty & Salons",
  "Legal Services",
  "Travel & Tourism",
  "Hospitals",
  "Shopping & Retail",
  "Fitness & Gym",
  "Construction",
  "Packers & Movers",
  "Financial Services",
  "Electronics & Repair",
  "Manufacturers",
  "Wholesalers & Distributors",
  "Agriculture & Farming",
  "IT & Software",
  "Event Services",
  "Other Services",
];

export default function RegisterPage() {
  const router = useRouter();

  const [form, setForm] = useState({
    name: "",
    owner: "",
    mobile: "",
    email: "",
    city: "",
    description: "",
    password: "",
    confirm: "",
    categories: [] as string[],
  });

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");

  const update = (key: string, value: string) => {
    setForm((previous) => ({ ...previous, [key]: value }));
  };

  const toggle = (category: string) => {
    setForm((previous) => ({
      ...previous,
      categories: previous.categories.includes(category)
        ? previous.categories.filter((item) => item !== category)
        : [...previous.categories, category],
    }));
  };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setOk("");

    const email = form.email.trim().toLowerCase();

    if (!form.name.trim() || !form.owner.trim() || !form.city.trim()) {
      setError("Business name, owner name aur city zaroor bharein.");
      return;
    }

    if (form.password.length < 8) {
      setError("Password kam se kam 8 characters ka hona chahiye.");
      return;
    }

    if (form.password !== form.confirm) {
      setError("Password aur confirm password match nahi karte.");
      return;
    }

    if (form.categories.length === 0) {
      setError("Kam se kam ek business category select karein.");
      return;
    }

    setBusy(true);

    try {
      const firebase = createClient();

      const { data, error: registrationError } =
        await firebase.auth.signUp({
          email,
          password: form.password,
          options: {
            data: {
              role: "seller",
              full_name: form.owner.trim(),
              owner_name: form.owner.trim(),
              business_name: form.name.trim(),
              mobile: form.mobile.trim(),
              city: form.city.trim(),
              description: form.description.trim(),
              categories: form.categories,
              account_status: "active",
              subscription_status: "free",
            },
          },
        });

      if (registrationError) {
        throw new Error(registrationError.message);
      }

      if (!data?.user) {
        throw new Error("Registration complete nahi hui. Dobara try karein.");
      }

      const { error: signOutError } = await firebase.auth.signOut();
      if (signOutError) throw new Error(signOutError.message);

      setOk(
        "Seller account successfully create ho gaya! Apne email inbox ya Spam folder mein verification link check karein. Email verify karne ke baad Seller Login karein."
      );

      setForm({
        name: "",
        owner: "",
        mobile: "",
        email: "",
        city: "",
        description: "",
        password: "",
        confirm: "",
        categories: [],
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Registration failed.";

      setError(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10">
      <div className="mx-auto max-w-3xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-900/5">
        <div className="bg-slate-900 px-6 py-8 text-white sm:px-10">
          <div className="flex items-center gap-4">
            <img src="/logo.jpg" alt="Grow Digital India Pro" className="h-14 w-14 rounded-lg bg-white object-contain" />
            <div>
              <p className="text-xs font-bold tracking-[0.2em] text-blue-300">GROW DIGITAL INDIA PRO</p>
              <h1 className="mt-1 text-2xl font-bold sm:text-3xl">List Your Business</h1>
              <p className="mt-1 text-sm text-slate-300">Create your free seller account and introduce your business to India.</p>
            </div>
          </div>
          <Link href="/" className="mt-5 inline-block text-sm text-blue-200 no-underline hover:text-white">← Back to home</Link>
        </div>

        <form onSubmit={submit} className="grid gap-5 p-6 sm:grid-cols-2 sm:p-10">
          <label className="grid gap-2 text-sm font-semibold text-slate-700">
            Business Name *
            <input
              required
              value={form.name}
              onChange={(e) => update("name", e.target.value)}
              placeholder="Enter business name"
              className="rounded-xl border border-slate-300 p-3 font-normal outline-none focus:border-blue-600"
            />
          </label>

          <label className="grid gap-2 text-sm font-semibold text-slate-700">
            Owner Name *
            <input
              required
              value={form.owner}
              onChange={(e) => update("owner", e.target.value)}
              placeholder="Enter owner name"
              className="rounded-xl border border-slate-300 p-3 font-normal outline-none focus:border-blue-600"
            />
          </label>

          <label className="grid gap-2 text-sm font-semibold text-slate-700">
            Mobile Number
            <input
              type="tel"
              value={form.mobile}
              onChange={(e) => update("mobile", e.target.value)}
              placeholder="Enter mobile number"
              className="rounded-xl border border-slate-300 p-3 font-normal outline-none focus:border-blue-600"
            />
          </label>

          <label className="grid gap-2 text-sm font-semibold text-slate-700">
            Email Address *
            <input
              required
              type="email"
              value={form.email}
              onChange={(e) => update("email", e.target.value)}
              placeholder="you@example.com"
              className="rounded-xl border border-slate-300 p-3 font-normal outline-none focus:border-blue-600"
            />
          </label>

          <label className="grid gap-2 text-sm font-semibold text-slate-700 sm:col-span-2">
            City *
            <input
              required
              value={form.city}
              onChange={(e) => update("city", e.target.value)}
              placeholder="Enter your city"
              className="rounded-xl border border-slate-300 p-3 font-normal outline-none focus:border-blue-600"
            />
          </label>

          <label className="grid gap-2 text-sm font-semibold text-slate-700 sm:col-span-2">
            Business Description
            <textarea
              rows={4}
              value={form.description}
              onChange={(e) => update("description", e.target.value)}
              placeholder="Tell customers about your business..."
              className="rounded-xl border border-slate-300 p-3 font-normal outline-none focus:border-blue-600"
            />
          </label>

          <div className="sm:col-span-2">
            <h2 className="mb-3 text-sm font-bold text-slate-800">
              Select Business Categories *
            </h2>

            <div className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
              {categories.map((category) => (
                <label
                  key={category}
                  className="flex cursor-pointer items-center gap-3 text-sm text-slate-700"
                >
                  <input
                    type="checkbox"
                    checked={form.categories.includes(category)}
                    onChange={() => toggle(category)}
                    className="h-4 w-4 accent-blue-700"
                  />
                  {category}
                </label>
              ))}
            </div>
          </div>

          <label className="grid gap-2 text-sm font-semibold text-slate-700">
            Create Password *
            <input
              required
              type="password"
              minLength={8}
              autoComplete="new-password"
              value={form.password}
              onChange={(e) => update("password", e.target.value)}
              placeholder="Minimum 8 characters"
              className="rounded-xl border border-slate-300 p-3 font-normal outline-none focus:border-blue-600"
            />
          </label>

          <label className="grid gap-2 text-sm font-semibold text-slate-700">
            Confirm Password *
            <input
              required
              type="password"
              minLength={8}
              autoComplete="new-password"
              value={form.confirm}
              onChange={(e) => update("confirm", e.target.value)}
              placeholder="Re-enter password"
              className="rounded-xl border border-slate-300 p-3 font-normal outline-none focus:border-blue-600"
            />
          </label>

          <div className="rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-900 sm:col-span-2">
            <strong>Free Seller Account</strong>
            <p className="mt-1">
              Basic registration and free listing are available at no cost.
              Verified badge, paid lead access and premium visibility require
              the applicable plan and admin approval.
            </p>
          </div>

          {error && (
            <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700 sm:col-span-2">
              {error}
            </p>
          )}

          {ok && (
            <p className="rounded-xl bg-green-50 p-3 text-sm text-green-800 sm:col-span-2">
              {ok}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-blue-700 p-4 font-bold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50 sm:col-span-2"
          >
            {busy ? "Creating Account..." : "Create Free Seller Account"}
          </button>

          <p className="text-center text-sm text-slate-600 sm:col-span-2">
            Already registered?{" "}
            <Link href="/login" className="font-bold text-blue-700">
              Seller Login
            </Link>
          </p>
        </form>
      </div>
    </main>
  );
}