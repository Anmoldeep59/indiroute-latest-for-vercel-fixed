"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signInWithEmailAndPassword, signOut } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { LockKeyhole, ShieldCheck } from "lucide-react";
import Brand from "../../../components/Brand";
import { auth, db } from "../../../lib/firebase";
import { friendlyFirebaseError } from "../../../lib/firebase-errors";
import { staffRoles } from "../_components/AdminProvider";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true); setError("");
    try {
      const result = await signInWithEmailAndPassword(auth, email.trim(), password);
      const profile = await getDoc(doc(db, "users", result.user.uid));
      const role = profile.data()?.role;
      if (!staffRoles.includes(role)) {
        await signOut(auth);
        setError("This account is not authorised for the IndiRoute operations console.");
        return;
      }
      router.replace("/admin");
    } catch (err) { setError(friendlyFirebaseError(err)); }
    finally { setLoading(false); }
  }

  return <main className="admin-login"><section className="admin-login-story"><Link href="/"><Brand dark /></Link><div><span>SECURE STAFF PORTAL</span><h1>Warehouse work,<br />without the paperwork.</h1><p>Receive parcels, record inspection details and keep every customer update in one controlled workspace.</p></div><ul><li><ShieldCheck aria-hidden="true" /> Role-protected access</li><li><LockKeyhole aria-hidden="true" /> Changes recorded for audit</li></ul></section><section className="admin-login-panel"><form onSubmit={submit}><Link className="admin-mobile-brand" href="/"><Brand /></Link><span className="admin-login-kicker">INDIROUTE OPERATIONS</span><h2>Staff sign in</h2><p>Use an authorised Firebase staff account. Customer accounts cannot open this area.</p><label>Email address<input required type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} /></label><label>Password<input required type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} /></label>{error && <div className="form-alert error" role="alert">{error}</div>}<button className="button primary" disabled={loading}>{loading ? "Checking access…" : "Open operations console →"}</button><Link className="admin-login-back" href="/">← Back to customer website</Link></form></section></main>;
}
