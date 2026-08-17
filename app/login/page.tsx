"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup } from "firebase/auth";
import Brand from "../../components/Brand";
import { auth, googleProvider } from "../../lib/firebase";
import { friendlyFirebaseError } from "../../lib/firebase-errors";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault(); setLoading(true); setError(""); setMessage("");
    try { await signInWithEmailAndPassword(auth, email.trim(), password); router.push("/dashboard"); }
    catch (err) { setError(friendlyFirebaseError(err)); }
    finally { setLoading(false); }
  }

  async function googleLogin() {
    setLoading(true); setError(""); setMessage("");
    try { await signInWithPopup(auth, googleProvider); router.push("/dashboard"); }
    catch (err) { setError(friendlyFirebaseError(err)); }
    finally { setLoading(false); }
  }

  async function resetPassword() {
    setError(""); setMessage("");
    if (!email.trim()) return setError("Enter your email first, then select Forgot password.");
    try { await sendPasswordResetEmail(auth, email.trim()); setMessage("Password reset email sent. Check your inbox."); }
    catch (err) { setError(friendlyFirebaseError(err)); }
  }

  return (
    <main className="auth-page">
      <section className="auth-story login-story"><Link href="/"><Brand dark /></Link><div><span className="kicker">WELCOME BACK</span><h1>Your India<br />shopping hub.</h1><p>Copy your India address, see which orders arrived and choose what you want shipped home.</p></div><div className="support-note"><span>Need help?</span><strong>contact@indiroute.co</strong></div></section>
      <section className="auth-panel"><div className="auth-card"><Link className="auth-mobile-brand" href="/"><Brand /></Link><span className="auth-step">CUSTOMER LOGIN</span><h2>Welcome back</h2><p className="auth-intro">Log in to access your personal IndiRoute dashboard.</p><form onSubmit={submit}><label>Email address<input required type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></label><label>Password<div className="password-label"><span /><button type="button" onClick={resetPassword}>Forgot password?</button></div><input required type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Your password" /></label>{error && <div className="form-alert error" role="alert">{error}</div>}{message && <div className="form-alert success">{message}</div>}<button className="button primary auth-submit" disabled={loading}>{loading ? "Logging in…" : "Log in →"}</button></form><div className="or"><span>or</span></div><button className="google-button" disabled={loading} onClick={googleLogin}><b>G</b> Continue with Google</button><p className="auth-switch">New to IndiRoute? <Link href="/signup">Create a free account</Link></p></div></section>
    </main>
  );
}
