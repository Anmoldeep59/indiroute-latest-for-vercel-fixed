"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { reload, sendEmailVerification } from "firebase/auth";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { ArrowUpRight, Box, Check, Combine, Copy, FileText, Headphones, LockKeyhole, Mail, MapPin, Package, Phone, Plane, ShoppingBag } from "lucide-react";
import { auth, customerIdFromUid, db } from "../../lib/firebase";
import { friendlyFirebaseError } from "../../lib/firebase-errors";
import { useDashboard } from "./_components/DashboardProvider";

const warehouse = ["IndiRoute — [YOUR LOCKER ID]", "Shiv Chowk, Ratia", "Haryana 125051, India", "+91 93509 51947"];
const readyStatuses = new Set(["ready_to_ship", "awaiting_payment", "packed"]);
const storedStatuses = new Set(["received", "inspection", "stored", "action_required"]);

export default function DashboardPage() {
  const { user, profile, setProfile, packages, packagesLoading, dataError } = useDashboard();
  const [mobile, setMobile] = useState("");
  const [country, setCountry] = useState("Australia");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  async function saveMobile(event: FormEvent) {
    event.preventDefault();
    if (!mobile.trim()) return;
    setError("");
    try {
      const customerId = profile.customerId || customerIdFromUid(user.uid);
      const next = { ...profile, fullName: profile.fullName || user.displayName || "IndiRoute customer", email: user.email ?? "", mobile: mobile.trim(), country, customerId, role: "customer" };
      await setDoc(doc(db, "users", user.uid), { ...next, updatedAt: serverTimestamp() }, { merge: true });
      setProfile(next);
      setMessage("Mobile number saved. Your personal India delivery address is now unlocked.");
    } catch (err) { setError(friendlyFirebaseError(err)); }
  }

  async function resendVerification() {
    try { await sendEmailVerification(user); setMessage("Verification email sent. Please check your inbox and spam folder."); }
    catch (err) { setError(friendlyFirebaseError(err)); }
  }

  async function checkVerification() {
    await reload(user);
    setMessage(auth.currentUser?.emailVerified ? "Email verified. Welcome to your dashboard." : "Your email is not verified yet.");
    if (auth.currentUser?.emailVerified) window.location.reload();
  }

  async function copyAddress() {
    const full = [`IndiRoute — ${profile.customerId}`, ...warehouse.slice(1)].join("\n");
    await navigator.clipboard.writeText(full);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  const isVerified = user.emailVerified;
  const hasMobile = Boolean(profile.mobile);
  const unlocked = isVerified && hasMobile;
  const storedCount = packages.filter((item) => storedStatuses.has(item.status || "received")).length;
  const readyCount = packages.filter((item) => readyStatuses.has(item.status || "")).length;
  const visibleError = error || dataError;

  return (
    <div className="dash-content" id="overview">
      {(message || visibleError) && <div className={`dashboard-notice ${visibleError ? "error" : "success"}`} role={visibleError ? "alert" : "status"}>{visibleError || message}<button aria-label="Dismiss notification" onClick={() => { setMessage(""); setError(""); }}>×</button></div>}

      {!isVerified && <section className="verification-gate"><div className="gate-icon"><Mail aria-hidden="true" /></div><div><span>STEP 1 OF 2</span><h2>Verify your email</h2><p>We sent a verification link to <strong>{user.email}</strong>. Your personal India address appears after verification.</p><div><button className="button primary" onClick={checkVerification}>I’ve verified my email</button><button className="text-action" onClick={resendVerification}>Resend email</button></div></div></section>}

      {isVerified && !hasMobile && <section className="verification-gate mobile-gate"><div className="gate-icon"><Phone aria-hidden="true" /></div><div><span>FINAL SECURITY STEP</span><h2>Add your mobile number</h2><p>Save your mobile number to reveal the India delivery address you will use when shopping online.</p><form onSubmit={saveMobile}><label className="sr-only" htmlFor="dashboard-mobile">Mobile number</label><input id="dashboard-mobile" required type="tel" inputMode="tel" autoComplete="tel" value={mobile} onChange={(event) => setMobile(event.target.value)} placeholder="Mobile with country code" /><label className="sr-only" htmlFor="dashboard-country">Country</label><select id="dashboard-country" value={country} onChange={(event) => setCountry(event.target.value)}><option>Australia</option><option>New Zealand</option><option>United Kingdom</option><option>Canada</option><option>United States</option><option>India</option><option>Other</option></select><button className="button primary">Show my India address →</button></form></div></section>}

      <section className="customer-roadmap" aria-labelledby="roadmap-title">
        <header><div><span>START HERE</span><h2 id="roadmap-title">How to get your parcel from India</h2><p>Follow these steps in order. You do not need to understand shipping terms—we guide you at every stage.</p></div></header>
        <ol>
          <li><Link href="/dashboard#address"><span><MapPin aria-hidden="true" /></span><div><b>1</b><strong>Copy your India address</strong><small>This is the delivery address you use on Indian shopping websites.</small></div></Link></li>
          <li><Link href="/dashboard#address"><span><ShoppingBag aria-hidden="true" /></span><div><b>2</b><strong>Shop on any Indian website</strong><small>At checkout, paste your IndiRoute address and include your IND number.</small></div></Link></li>
          <li><Link href="/dashboard/packages"><span><Package aria-hidden="true" /></span><div><b>3</b><strong>We receive your orders</strong><small>Each order appears under My Parcels after it reaches our India address.</small></div></Link></li>
          <li><Link href="/dashboard/consolidations"><span><Combine aria-hidden="true" /></span><div><b>4</b><strong>Choose parcels to ship</strong><small>Select two or more orders and we will pack them together in one box.</small></div></Link></li>
          <li><Link href="/dashboard/quotes"><span><FileText aria-hidden="true" /></span><div><b>5</b><strong>Check price & pay</strong><small>Calculate an estimate anytime, then proceed to payment when your exact packed price is ready.</small></div></Link></li>
        </ol>
      </section>

      <section className="welcome-grid">
        <article className={`locker-card ${unlocked ? "unlocked" : "locked"}`} id="address"><div className="card-top"><span>YOUR PERSONAL INDIA ADDRESS</span><i>{unlocked ? "Ready to use" : "Locked"}</i></div>{unlocked ? <><strong className="customer-id">{profile.customerId}</strong><p>Copy the complete address and paste it as the delivery address when shopping on an Indian website.</p><button onClick={copyAddress}>{copied ? <><Check aria-hidden="true" /> Address copied</> : <><Copy aria-hidden="true" /> Copy my India address</>}</button></> : <><div className="big-lock"><LockKeyhole aria-hidden="true" /></div><strong>Complete account security</strong><p>Verify your email and add a mobile number to unlock.</p></>}</article>
        <Link className="summary-card summary-link" href="/dashboard/packages"><div><span>Packages in storage</span><strong>{packagesLoading ? "—" : storedCount}</strong><small>{storedCount ? "View and manage your parcels" : "No packages received yet"}</small></div><span className="summary-icon"><Box aria-hidden="true" /></span></Link>
        <Link className="summary-card summary-link" href="/dashboard/packages"><div><span>Ready to ship</span><strong>{packagesLoading ? "—" : readyCount}</strong><small>{readyCount ? "Choose your next shipping step" : "Nothing awaiting shipment"}</small></div><span className="summary-icon"><Plane aria-hidden="true" /></span></Link>
      </section>

      <section className="dash-lower">
        <article className="warehouse-card"><div className="panel-title"><div><span>USE THIS AT STORE CHECKOUT</span><h2>Your India delivery address</h2></div><span className="india-flag" role="img" aria-label="India">IN</span></div>{unlocked ? <div className="address-content"><strong>IndiRoute — {profile.customerId}</strong><p>Shiv Chowk, Ratia<br />Haryana 125051, India<br />Phone: +91 93509 51947</p><div className="address-tip"><b>Important</b> Put “IndiRoute — {profile.customerId}” in the recipient/name field.</div><button onClick={copyAddress}>{copied ? <><Check aria-hidden="true" /> Copied</> : <><Copy aria-hidden="true" /> Copy full address</>}</button></div> : <div className="address-blur"><div /><div /><div /><span><LockKeyhole aria-hidden="true" /> Address locked</span></div>}</article>
        <article className="activity-card" id="activity"><div className="panel-title"><div><span>RECENT PACKAGES</span><h2>Your journey</h2></div></div>{packages.length ? <div className="recent-package-list">{packages.slice(0, 3).map((item) => <Link href={`/dashboard/packages/${item.id}`} key={item.id}><span><Package aria-hidden="true" /></span><div><strong>{item.storeName || item.description || "Warehouse package"}</strong><small>{item.packageCode || item.trackingNumber || "Package received"}</small></div><i>{formatStatus(item.status)}</i></Link>)}</div> : <div className="empty-state"><span><ArrowUpRight aria-hidden="true" /></span><strong>No activity yet</strong><p>Your packages and shipping updates will appear here.</p><Link href="/dashboard/packages">Open My Packages →</Link></div>}</article>
      </section>

      <section className="dash-help" id="support"><Headphones aria-hidden="true" /><div><span>Need help with your first order?</span><strong>We’re here across India and Australia.</strong></div><a href="mailto:contact@indiroute.co">contact@indiroute.co</a><a href="tel:+919350951947">India: +91 93509 51947</a><a href="tel:+61413111562">Australia: +61 413 111 562</a></section>
    </div>
  );
}

function formatStatus(status?: string) {
  return (status || "received").replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}
