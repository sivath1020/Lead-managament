"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";

type Step = "send" | "verify" | "send-reset" | "reset";

const fieldClass = "mt-1 block w-full border border-slate-300 px-3 py-2 focus-visible:outline-2 focus-visible:outline-blue-700";
const headings: Record<Step, string> = {
  send: "Confirm your Rate Sheet credentials",
  verify: "Enter your email verification code",
  "send-reset": "Recover your Rate Sheet password",
  reset: "Enter the reset code and choose a new password",
};

export default function RateSheetVerification({ emailConfigured, authorizedEmail }: {
  emailConfigured: boolean;
  authorizedEmail?: string;
}) {
  const router = useRouter();
  const [step, setStep] = useState<Step>("send");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const canVerify = emailConfigured && !!authorizedEmail;
  const requestingCode = step === "send" || step === "send-reset";
  const resetting = step === "send-reset" || step === "reset";

  function goTo(next: Step) {
    setStep(next);
    setError("");
    setNotice("");
    setShowPassword(false);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !canVerify) return;

    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    setPending(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/rate-sheet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...fields, action: step }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Verification failed.");

      form.reset();
      if (step === "send") goTo("verify");
      else if (step === "send-reset") goTo("reset");
      else if (step === "reset") {
        goTo("send");
        setNotice("Rate Sheet password updated. Use it to sign in and request a new verification code.");
      } else router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form key={step} method="post" onSubmit={submit} className="w-full space-y-4 border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <ol aria-label={resetting ? "Password reset steps" : "Verification steps"} className="grid grid-cols-2 gap-2 border-b border-slate-200 pb-4 text-sm font-medium">
        <li aria-current={requestingCode ? "step" : undefined} className={requestingCode ? "text-blue-700" : "text-slate-600"}>1. {resetting ? "Email address" : "Rate Sheet credentials"}</li>
        <li aria-current={!requestingCode ? "step" : undefined} className={!requestingCode ? "text-blue-700" : "text-slate-600"}>2. {resetting ? "Code and new password" : "Email OTP"}</li>
      </ol>
      <h2 className="font-semibold">{headings[step]}</h2>

      {requestingCode ? (
        <label className="block text-sm">Email address
          <input name="email" type="email" autoComplete="off" defaultValue={authorizedEmail ?? ""} required className={fieldClass} />
        </label>
      ) : (
        <>
          <p className="text-sm text-slate-600">Check your authorized Rate Sheet email address for the code.</p>
          <label className="block text-sm">Eight-digit code
            <input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{8}" maxLength={8} required className={fieldClass} />
          </label>
        </>
      )}

      {(step === "send" || step === "reset") && (
        <div>
          <label htmlFor="rate-sheet-password" className="block text-sm">{resetting ? "New Rate Sheet password" : "Rate Sheet password"}</label>
          <div className="relative">
            <input id="rate-sheet-password" name="password" type={showPassword ? "text" : "password"} autoComplete={resetting ? "new-password" : "current-password"} minLength={resetting ? 10 : undefined} maxLength={72} required className={`${fieldClass} pr-11`} />
            <button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(value => !value)} className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-600 hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-blue-700">
              {showPassword ? <EyeOff aria-hidden="true" size={18} /> : <Eye aria-hidden="true" size={18} />}
            </button>
          </div>
        </div>
      )}
      {step === "reset" && (
        <label className="block text-sm">Confirm new password
          <input name="confirmPassword" type={showPassword ? "text" : "password"} autoComplete="new-password" minLength={10} maxLength={72} required className={fieldClass} />
        </label>
      )}

      {!canVerify && (
        <div role="status" className="space-y-1 border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
          {!emailConfigured && <p>OTP delivery is unavailable until the email sender is configured.</p>}
          {!authorizedEmail && <p>The authorized Rate Sheet email address has not been configured.</p>}
        </div>
      )}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="text-sm text-emerald-800">{notice}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending || !canVerify} className="bg-[#081F3A] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
          {pending ? "Please wait…" : step === "send" ? "Send verification code" : step === "send-reset" ? "Send reset code" : step === "reset" ? "Reset password" : "Unlock Rate Sheet"}
        </button>
        {step === "send" && <button type="button" disabled={pending} onClick={() => goTo("send-reset")} className="text-sm font-semibold text-blue-700 hover:underline">Forgot password?</button>}
        {!requestingCode && <button type="button" disabled={pending} onClick={() => goTo(resetting ? "send-reset" : "send")} className="text-sm font-medium text-blue-700 hover:underline">Request a new code</button>}
        {resetting && <button type="button" disabled={pending} onClick={() => goTo("send")} className="text-sm font-medium text-blue-700 hover:underline">Back to verification</button>}
      </div>
    </form>
  );
}
