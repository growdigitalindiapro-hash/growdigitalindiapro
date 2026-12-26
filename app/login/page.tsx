"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  Loader2,
} from "lucide-react";
import { createClient } from "../../lib/firebase/client";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const supabase = createClient();

      const { data: authData, error: authError } =
        await supabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password,
        });

      if (authError) throw authError;
      if (!authData.user) throw new Error("Login user details nahi mile.");
      if (authData.user.emailVerified === false) {
        await supabase.auth.signOut();
        throw new Error("Pehle apna email verify karein. Inbox ya Spam folder mein verification link check karein.");
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role, account_status")
        .eq("id", authData.user.id)
        .maybeSingle();

      if (profileError) throw profileError;

      if (profile?.account_status && profile.account_status !== "active") {
        await supabase.auth.signOut();
        throw new Error("Aapka account active nahi hai. Admin se sampark karein.");
      }

      // Admin role public signup se kabhi assign nahi hota.
      // Admin ko trusted SQL se manually promote kiya jana chahiye.
      const role = profile?.role || authData.user.user_metadata?.role;

      setSuccess("Login successful! Dashboard open ho raha hai...");

      if (role === "admin") {
        router.replace("/admin/dashboard");
      } else if (role === "buyer" || role === "seller") {
        router.replace("/my-profile");
      } else {
        await supabase.auth.signOut();
        throw new Error("Account role nahi mila. Support se sampark karein.");
      }

      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Login nahi ho paya. Dobara koshish karein."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotPassword() {
    if (!email.trim()) {
      setError("Pehle apna registered email address enter karein.");
      return;
    }

    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const supabase = createClient();

      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        email.trim().toLowerCase(),
        {
          redirectTo: `${window.location.origin}/reset-password`,
        }
      );

      if (resetError) throw resetError;

      setSuccess("Password reset link aapke email par bhej diya gaya hai.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Password reset link nahi bheja ja saka."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <img src="/logo.jpg" alt="Grow Digital India Pro" className="mx-auto mb-4 h-20 w-20 object-contain" />

          <h1 className="text-3xl font-bold text-slate-900">
            Grow Digital India Pro
          </h1>

          <p className="text-slate-600 mt-2">
            Business Growth & Management Platform
          </p>
        </div>

        <div className="bg-white rounded-3xl p-7 sm:p-9 shadow-2xl">
          <div className="mb-7">
            <h2 className="text-2xl font-bold text-slate-900">
              Welcome Back!
            </h2>

          </div>

          {error && (
            <div className="mb-5 rounded-xl bg-red-50 border border-red-200 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {success && (
            <div className="mb-5 rounded-xl bg-green-50 border border-green-200 p-3 text-sm text-green-700">
              {success}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">
                Email Address
              </label>

              <div className="relative">
                <Mail
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                  size={19}
                />

                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email"
                  required
                  autoComplete="email"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3.5 pl-12 pr-4 text-slate-900 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">
                Password
              </label>

              <div className="relative">
                <Lock
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                  size={19}
                />

                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  required
                  autoComplete="current-password"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3.5 pl-12 pr-12 text-slate-900 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-blue-600"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleForgotPassword}
                disabled={loading}
                className="text-sm font-semibold text-blue-600 hover:text-blue-800 disabled:opacity-60"
              >
                Forgot Password?
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-blue-600 py-4 font-bold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700 disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="animate-spin" size={20} />
                  Please wait...
                </>
              ) : (
                <>
                  Sign In
                  <ArrowRight size={20} />
                </>
              )}
            </button>
          </form>

          <div className="mt-5 rounded-2xl bg-slate-50 p-4">
            <p className="mb-3 text-center text-sm font-semibold text-slate-700">New to Grow Digital India Pro?</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <Link href="/buyer/register" className="rounded-xl border border-blue-200 bg-white px-3 py-3 text-center text-sm font-semibold text-blue-800 no-underline transition hover:border-blue-400 hover:bg-blue-50">
                Create a buyer account
              </Link>
              <Link href="/register" className="rounded-xl border border-emerald-200 bg-white px-3 py-3 text-center text-sm font-semibold text-emerald-800 no-underline transition hover:border-emerald-400 hover:bg-emerald-50">
                Create a business account
              </Link>
            </div>
          </div>

          <div className="mt-7 border-t border-slate-100 pt-6">
            <div className="flex items-center justify-center gap-2 text-xs text-slate-500">
              <ShieldCheck size={17} className="text-green-600" />
              Secure Authentication Powered by Firebase
            </div>
          </div>
        </div>

        <p className="text-center text-xs text-slate-500 mt-7">
          © {new Date().getFullYear()} Grow Digital India Pro. All Rights Reserved.
        </p>
      </div>
    </main>
  );
}
