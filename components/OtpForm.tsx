"use client";

import { FormEvent, useEffect, useState } from "react";
import { confirmOtp, requestOtp, type OtpPurpose } from "../lib/otp-client";

export default function OtpForm({
  email,
  purpose,
  submitLabel,
  onVerified,
  onBack,
}: {
  email: string;
  purpose: OtpPurpose;
  submitLabel: string;
  onVerified: () => Promise<void>;
  onBack: () => void;
}) {
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [wait, setWait] = useState(45);
  const [error, setError] = useState("");
  const [message, setMessage] = useState(`We sent a 6-digit code to ${email}.`);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = window.setTimeout(() => setWait((current) => current - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [wait]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await confirmOtp(email, otp, purpose);
      await onVerified();
    } catch (err) {
      setError(err instanceof Error ? err.message : "That code could not be verified.");
    } finally {
      setLoading(false);
    }
  }

  async function resend() {
    setError("");
    setResending(true);
    try {
      await requestOtp(email, purpose);
      setWait(45);
      setMessage(`A new code was sent to ${email}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not resend the code.");
    } finally {
      setResending(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <p className="auth-intro">{message}</p>
      <label>
        6-digit code
        <input
          required
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="\d{6}"
          maxLength={6}
          className="otp-input"
          value={otp}
          onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))}
          placeholder="000000"
        />
      </label>
      {error && <div className="form-alert error" role="alert">{error}</div>}
      <button className="button primary auth-submit" disabled={loading || otp.length !== 6}>
        {loading ? "Checking code…" : submitLabel}
      </button>
      <div className="otp-actions">
        <button type="button" onClick={onBack} disabled={loading}>Use a different email</button>
        <button type="button" onClick={resend} disabled={loading || resending || wait > 0}>
          {wait > 0 ? `Resend in ${wait}s` : resending ? "Sending…" : "Resend code"}
        </button>
      </div>
    </form>
  );
}
