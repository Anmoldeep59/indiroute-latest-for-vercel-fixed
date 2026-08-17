"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createUserWithEmailAndPassword, signInWithPopup, updateProfile } from "firebase/auth";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import Brand from "../../components/Brand";
import OtpForm from "../../components/OtpForm";
import { auth, customerIdFromUid, db, googleProvider } from "../../lib/firebase";
import { friendlyFirebaseError } from "../../lib/firebase-errors";
import { requestOtp } from "../../lib/otp-client";
import { sendNotification } from "../../lib/notify-client";

const countries = ["Australia", "New Zealand", "United Kingdom", "Canada", "United States", "India", "Other"];

export default function SignupPage() {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", mobile: "", country: "Australia", email: "", password: "" });
  const [step, setStep] = useState<"form" | "otp">("form");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function saveProfile(uid: string, email: string | null, name: string | null, otpVerified = false) {
    await setDoc(doc(db, "users", uid), {
      uid,
      fullName: form.name.trim() || name || "IndiRoute customer",
      email: email ?? form.email.trim(),
      mobile: form.mobile.trim(),
      country: form.country,
      customerId: customerIdFromUid(uid),
      role: "customer",
      emailOtpVerified: otpVerified,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }, { merge: true });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!form.mobile.trim()) return setError("Enter your mobile number to unlock your personal India address.");
    setLoading(true);
    try {
      await requestOtp(form.email.trim(), "signup");
      setStep("otp");
    } catch (err) {
      setError(err instanceof Error ? err.message : friendlyFirebaseError(err));
    } finally {
      setLoading(false);
    }
  }

  async function finishSignup() {
    try {
      const result = await createUserWithEmailAndPassword(auth, form.email.trim(), form.password);
      await updateProfile(result.user, { displayName: form.name.trim() });
      await saveProfile(result.user.uid, result.user.email, form.name, true);
      await sendNotification("welcome", {
        name: form.name.trim(),
        customerId: customerIdFromUid(result.user.uid),
      });
      router.push("/dashboard");
    } catch (err) {
      throw new Error(friendlyFirebaseError(err));
    }
  }

  async function googleSignup() {
    setError("");
    if (!form.name.trim() || !form.mobile.trim()) return setError("Enter your name and mobile number before continuing with Google.");
    setLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      await saveProfile(result.user.uid, result.user.email, result.user.displayName, Boolean(result.user.emailVerified));
      await sendNotification("welcome", {
        name: form.name.trim() || result.user.displayName || "",
        customerId: customerIdFromUid(result.user.uid),
      });
      router.push("/dashboard");
    } catch (err) {
      setError(friendlyFirebaseError(err));
    } finally {
      setLoading(false);
    }
  }

  const update = (field: keyof typeof form, value: string) => setForm((current) => ({ ...current, [field]: value }));

  return (
    <main className="auth-page">
      <section className="auth-story">
        <Link href="/"><Brand dark /></Link>
        <div>
          <span className="kicker">YOUR PERSONAL INDIA ADDRESS</span>
          <h1>One account.<br />All of India.</h1>
          <p>Shop across Indian stores, see every parcel that arrives, combine your orders and ship worldwide.</p>
        </div>
        <ul>
          <li><b>01</b> Free personal India address</li>
          <li><b>02</b> 20 days free storage</li>
          <li><b>03</b> See every order that arrives</li>
        </ul>
      </section>
      <section className="auth-panel">
        <div className="auth-card">
          <Link className="auth-mobile-brand" href="/"><Brand /></Link>
          <span className="auth-step">{step === "otp" ? "EMAIL CODE" : "CREATE YOUR ACCOUNT"}</span>
          <h2>{step === "otp" ? "Check your email" : "Get your India address"}</h2>
          {step === "form" ? (
            <>
              <p className="auth-intro">Create an account with email and password. We will email a one-time code before the account is created.</p>
              <form onSubmit={submit}>
                <label>Full name<input required autoComplete="name" value={form.name} onChange={(e) => update("name", e.target.value)} placeholder="Your full name" /></label>
                <div className="form-row">
                  <label>Mobile number<input required type="tel" inputMode="tel" autoComplete="tel" value={form.mobile} onChange={(e) => update("mobile", e.target.value)} placeholder="e.g. +61 4..." /></label>
                  <label>Country<select value={form.country} onChange={(e) => update("country", e.target.value)}>{countries.map((country) => <option key={country}>{country}</option>)}</select></label>
                </div>
                <label>Email address<input required type="email" autoComplete="email" value={form.email} onChange={(e) => update("email", e.target.value)} placeholder="you@example.com" /></label>
                <label>Password<input required minLength={8} type="password" autoComplete="new-password" value={form.password} onChange={(e) => update("password", e.target.value)} placeholder="At least 8 characters" /></label>
                {error && <div className="form-alert error" role="alert">{error}</div>}
                <button className="button primary auth-submit" disabled={loading}>{loading ? "Sending code…" : "Send verification code →"}</button>
              </form>
              <div className="or"><span>or</span></div>
              <button className="google-button" disabled={loading} onClick={googleSignup}><b>G</b> Continue with Google</button>
              <p className="auth-switch">Already have an account? <Link href="/login">Log in</Link></p>
              <small className="auth-legal">By continuing, you agree to IndiRoute’s Terms and Privacy Policy.</small>
            </>
          ) : (
            <>
              {error && <div className="form-alert error" role="alert">{error}</div>}
              <OtpForm
                email={form.email.trim()}
                purpose="signup"
                submitLabel="Verify and create account →"
                onVerified={finishSignup}
                onBack={() => { setStep("form"); setError(""); }}
              />
              <div className="or"><span>or</span></div>
              <button className="google-button" disabled={loading} onClick={googleSignup}><b>G</b> Continue with Google</button>
            </>
          )}
        </div>
      </section>
    </main>
  );
}
