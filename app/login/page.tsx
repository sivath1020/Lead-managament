"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { getDefaultRouteForRole } from "@/app/lib/navigation";

export default function LoginPage() {
  const [employeeId, setEmployeeId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employee_id: employeeId,
          password,
        }),
      });

      const data = await res.json();

      if (res.ok) {
        router.push(getDefaultRouteForRole(data.role));
      } else {
        setError(data.error || "Login failed");
      }
    } catch (err) {
      setError("An error occurred");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#f4f9ff]">

      {/* Soft background decorations */}
      <div className="absolute -left-40 -top-40 h-[420px] w-[420px] rounded-full bg-blue-100/60" />
      <div className="absolute -bottom-40 -left-20 h-[380px] w-[380px] rounded-full bg-blue-100/70" />
      <div className="absolute right-[-180px] top-[-120px] h-[520px] w-[520px] rounded-full bg-orange-50/70" />

      <div className="relative z-10 mx-auto grid min-h-screen w-full max-w-[1600px] grid-cols-1 items-center gap-10 px-6 py-8 lg:grid-cols-[0.9fr_1.05fr_0.9fr] lg:px-12 xl:px-16">

        {/* LEFT SIDE */}
        <section className="hidden lg:flex flex-col justify-center">

          {/* Temporary text logo - replace with actual logo image later */}
          <div className="mb-16">

          </div>

          <div>
            <h1 className="text-[42px] font-bold leading-[1.18] text-[#102c55] xl:text-[48px]">
              Better Leads.
            </h1>

            <h2 className="mt-1 text-[42px] font-bold leading-[1.18] xl:text-[48px]">
              <span className="text-blue-600">Bigger </span>
              <span className="text-orange-500">Journeys.</span>
            </h2>

            <div className="mt-5 flex gap-5">
              <span className="h-[3px] w-28 rounded-full bg-orange-400" />
              <span className="h-[3px] w-14 rounded-full bg-orange-400" />
            </div>

            <p className="mt-6 text-lg leading-7 text-slate-500">
              Track. Manage. Convert.
              <br />
              All your leads, in one place.
            </p>

            <div className="mt-10 space-y-6">

              <div className="flex items-center gap-4">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-100 text-blue-600">
                  <UsersIcon />
                </div>
                <span className="font-semibold text-[#17345d]">
                  Manage Leads
                </span>
              </div>

              <div className="flex items-center gap-4">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-green-100 text-green-600">
                  <TrendIcon />
                </div>
                <span className="font-semibold text-[#17345d]">
                  Track Progress
                </span>
              </div>

              <div className="flex items-center gap-4">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-orange-100 text-orange-500">
                  <CalendarIcon />
                </div>
                <span className="font-semibold text-[#17345d]">
                  Drive More Bookings
                </span>
              </div>

            </div>
          </div>
        </section>

        {/* LOGIN CARD */}
        <section className="flex items-center justify-center">

          <div className="relative w-full max-w-[540px] overflow-hidden rounded-[22px] border border-blue-100 bg-white/95 px-8 py-10 shadow-[0_20px_60px_rgba(36,94,160,0.18)] sm:px-10">

            {/* Orange corner */}
            <div className="absolute -left-10 -top-10 h-28 w-28 rounded-full bg-orange-400" />

            {/* Blue decorative corner */}
            <div className="absolute -right-12 -top-12 h-36 w-36 rounded-full bg-blue-50" />

            <div className="relative z-10">

              {/* Center Logo */}
              <div className="text-center">

                <img
                  src="/images/aspire-holidays-logo.png"
                  alt="Aspire Holidays"
                  className="mx-auto h-auto w-[280px] max-w-full object-contain"
                />

                <h2 className="mt-6 text-2xl font-bold text-[#102c55]">
                  Lead Management System
                </h2>

                <p className="mt-2 text-sm text-slate-500">
                  Sign in to continue to your dashboard
                </p>

              </div>

              {error && (
                <div className="mt-6 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">
                  {error}
                </div>
              )}

              <form onSubmit={handleLogin} className="mt-8 space-y-4">

                {/* Employee ID */}
                <div className="relative">

                  <span className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-slate-500">
                    <UserIcon />
                  </span>

                  <input
                    type="text"
                    required
                    value={employeeId}
                    onChange={(e) => setEmployeeId(e.target.value)}
                    placeholder="Employee ID"
                    className="h-14 w-full rounded-full border border-slate-200 bg-white pl-14 pr-12 text-slate-800 outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
                  />

                  <span className="pointer-events-none absolute right-5 top-1/2 -translate-y-1/2 text-slate-400">
                    <IdIcon />
                  </span>

                </div>

                {/* Password */}
                <div className="relative">

                  <span className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-slate-500">
                    <LockIcon />
                  </span>

                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password"
                    className="h-14 w-full rounded-full border border-slate-200 bg-white pl-14 pr-14 text-slate-800 outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-5 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-blue-600"
                    aria-label="Toggle password visibility"
                  >
                    <EyeIcon />
                  </button>

                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="flex h-14 w-full items-center justify-center gap-3 rounded-full bg-gradient-to-r from-blue-700 to-sky-500 font-semibold text-white shadow-lg shadow-blue-200 transition hover:-translate-y-0.5 hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <LoginIcon />

                  {loading ? "Logging in..." : "Login"}
                </button>

              </form>
            </div>
          </div>
        </section>

        {/* RIGHT TRAVEL VISUAL */}
        <section className="relative hidden min-h-[650px] lg:block">
          <div className="absolute inset-0 flex items-center justify-center">
            <img
              src="/login-travel.png"
              alt="Travel - Airplane Passport and Boarding Pass"
              className="w-full max-w-[650px] object-contain drop-shadow-2xl"
            />
          </div>
        </section>

      </div>
    </main>
  );
}

/* =========================
   INLINE SVG ICONS
========================= */

function UserIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="M20 21a8 8 0 0 0-16 0" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}

function UsersIcon() {
  return (
    <svg
      width="21"
      height="21"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg
      width="19"
      height="19"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <rect x="3" y="11" width="18" height="10" rx="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

function EyeIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function IdIcon() {
  return (
    <svg
      width="19"
      height="19"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <circle cx="9" cy="12" r="2" />
      <path d="M13 10h5M13 14h5" />
    </svg>
  );
}

function LoginIcon() {
  return (
    <svg
      width="19"
      height="19"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
      <path d="m10 17 5-5-5-5" />
      <path d="M15 12H3" />
    </svg>
  );
}

function TrendIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="m3 17 6-6 4 4 8-8" />
      <path d="M14 7h7v7" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M16 3v4M8 3v4M3 11h18" />
    </svg>
  );
}