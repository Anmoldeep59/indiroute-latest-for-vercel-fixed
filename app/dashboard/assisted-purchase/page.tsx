"use client";

import { FormEvent, useEffect, useState } from "react";
import { addDoc, collection, onSnapshot, query, serverTimestamp, where } from "firebase/firestore";
import { ExternalLink, Link2, PackageCheck, ShieldCheck, ShoppingBag } from "lucide-react";
import { db } from "../../../lib/firebase";
import { friendlyFirebaseError } from "../../../lib/firebase-errors";
import { sendNotification } from "../../../lib/notify-client";
import { startCheckout } from "../../../lib/start-checkout";
import { useDashboard } from "../_components/DashboardProvider";
import { formatDate, StatusBadge } from "../packages/page";

type PurchaseRequest = {
  id: string;
  productUrl?: string;
  productName?: string;
  quantity?: number;
  color?: string;
  size?: string;
  instructions?: string;
  status?: string;
  totalInr?: number;
  adminNote?: string;
  createdAt?: unknown;
};

export default function AssistedPurchasePage() {
  const { user, profile } = useDashboard();
  const [requests, setRequests] = useState<PurchaseRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [productUrl, setProductUrl] = useState("");
  const [productName, setProductName] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [color, setColor] = useState("");
  const [size, setSize] = useState("");
  const [instructions, setInstructions] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [paying, setPaying] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const purchaseQuery = query(collection(db, "assistedPurchases"), where("userId", "==", user.uid));
    return onSnapshot(purchaseQuery, (snapshot) => {
      const records = snapshot.docs.map((item) => ({ id: item.id, ...item.data() } as PurchaseRequest));
      setRequests(records);
      setLoading(false);
    }, (err) => { setError(friendlyFirebaseError(err)); setLoading(false); });
  }, [user.uid]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(""); setMessage("");
    if (!user.emailVerified && !profile.emailOtpVerified) return setError("Verify your email with the login code before asking us to buy a product for you.");
    if (!profile.mobile) return setError("Add your mobile number on the Overview page before sending a request.");
    try {
      const url = new URL(productUrl);
      if (!url.protocol.startsWith("http")) throw new Error();
    } catch { return setError("Enter a complete product link beginning with https://"); }
    setSubmitting(true);
    try {
      await addDoc(collection(db, "assistedPurchases"), {
        userId: user.uid,
        customerId: profile.customerId || "",
        productUrl: productUrl.trim(),
        productName: productName.trim(),
        quantity,
        color: color.trim(),
        size: size.trim(),
        instructions: instructions.trim(),
        status: "requested",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const savedName = productName.trim();
      const savedQuantity = quantity;
      setProductUrl(""); setProductName(""); setQuantity(1); setColor(""); setSize(""); setInstructions("");
      await sendNotification("assisted_requested", {
        name: profile.fullName,
        customerId: profile.customerId,
        productName: savedName,
        quantity: savedQuantity,
      });
      setMessage("Request sent. Our team will verify the product and add the final INR estimate here.");
    } catch (err) { setError(friendlyFirebaseError(err)); }
    finally { setSubmitting(false); }
  }

  async function payEstimate(item: PurchaseRequest) {
    setError(""); setMessage(""); setPaying(item.id);
    try {
      await startCheckout("assisted_purchase", item.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : friendlyFirebaseError(err));
      setPaying("");
    }
  }

  return <div className="dash-content dashboard-page">
    <div className="page-heading"><div><span>OPTIONAL HELP</span><h1>Buy for me</h1><p>If an Indian website does not accept your card, paste the product link here. We check it and tell you the full price before buying anything.</p></div></div>
    {(message || error) && <div className={`dashboard-notice ${error ? "error" : "success"}`} role={error ? "alert" : "status"}>{error || message}<button aria-label="Dismiss notification" onClick={() => { setError(""); setMessage(""); }}>×</button></div>}
    <section className="purchase-layout">
      <form className="purchase-form" onSubmit={submit}>
        <div className="panel-title"><div><span>NEW REQUEST</span><h2>Tell us what to buy</h2></div><ShoppingBag aria-hidden="true" /></div>
        <div className="purchase-fields">
          <label className="full">Product link<input required type="url" inputMode="url" value={productUrl} onChange={(event) => setProductUrl(event.target.value)} placeholder="https://www.indian-store.com/product" /></label>
          <label className="full">Product name<input required maxLength={120} value={productName} onChange={(event) => setProductName(event.target.value)} placeholder="Example: Cotton kurta set" /></label>
          <label>Quantity<input required type="number" min="1" max="10" value={quantity} onChange={(event) => setQuantity(Math.max(1, Math.min(10, Number(event.target.value))))} /></label>
          <label>Preferred colour <span>(optional)</span><input maxLength={50} value={color} onChange={(event) => setColor(event.target.value)} placeholder="Navy blue" /></label>
          <label>Size <span>(optional)</span><input maxLength={50} value={size} onChange={(event) => setSize(event.target.value)} placeholder="M / UK 8 / 42" /></label>
          <label className="full">Special instructions <span>(optional)</span><textarea maxLength={500} value={instructions} onChange={(event) => setInstructions(event.target.value)} placeholder="Alternative colour, seller preference, budget limit, or anything we should check…" /></label>
        </div>
        <div className="purchase-submit"><div><ShieldCheck aria-hidden="true" /><p><strong>No payment is taken now</strong><span>We first verify the seller, product price, domestic delivery and service fee.</span></p></div><button className="button primary" disabled={submitting}>{submitting ? "Sending request…" : "Send purchase request"}</button></div>
      </form>
      <aside className="purchase-guide"><div><PackageCheck aria-hidden="true" /><span>HOW IT WORKS</span><h2>Clear price before purchase</h2><ol><li><b>1</b><p><strong>Share the link</strong><small>Add colour, size and quantity.</small></p></li><li><b>2</b><p><strong>We verify it</strong><small>Our India team checks the listing and seller.</small></p></li><li><b>3</b><p><strong>Review the estimate</strong><small>See product, local delivery and service fees.</small></p></li><li><b>4</b><p><strong>Approve before payment</strong><small>Nothing is purchased without confirmation.</small></p></li></ol></div></aside>
    </section>
    <section className="purchase-history"><div className="panel-title"><div><span>REQUEST HISTORY</span><h2>Your products</h2></div></div>{loading ? <div className="selection-loading"><span className="loader" /> Loading requests…</div> : requests.length ? <div className="purchase-request-list">{requests.map((item) => {
      const canPay = typeof item.totalInr === "number" && item.totalInr > 0 && ["estimated", "approved", "payment_pending"].includes(item.status || "");
      return <article key={item.id}><span className="purchase-request-icon"><ShoppingBag aria-hidden="true" /></span><div className="purchase-request-main"><strong>{item.productName || "Product request"}</strong><small>{item.quantity || 1} item{item.quantity === 1 ? "" : "s"} · Requested {formatDate(item.createdAt)}</small>{item.adminNote && <p>{item.adminNote}</p>}{canPay && <button className="request-pay" type="button" disabled={paying === item.id} onClick={() => payEstimate(item)}>{paying === item.id ? "Opening Stripe…" : "Pay with Stripe"}</button>}</div><div className="purchase-price"><small>Estimate</small><strong>{typeof item.totalInr === "number" ? `₹${item.totalInr.toLocaleString("en-IN")}` : "Pending"}</strong></div><StatusBadge status={item.status} /><a href={item.productUrl} target="_blank" rel="noreferrer" aria-label={`Open ${item.productName || "product"} link`}><ExternalLink aria-hidden="true" /></a></article>;
    })}</div> : <div className="purchase-empty"><Link2 aria-hidden="true" /><strong>No product requests yet</strong><p>Paste your first Indian store link above and we’ll check it for you.</p></div>}</section>
  </div>;
}
