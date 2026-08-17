"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { collection, deleteField, doc, onSnapshot, query, runTransaction, serverTimestamp, where, type DocumentReference } from "firebase/firestore";
import { ArrowRight, Calculator, Check, Combine, LockKeyhole, Package, ShieldCheck, Sparkles, Trash2 } from "lucide-react";
import { db } from "../../../lib/firebase";
import { friendlyFirebaseError } from "../../../lib/firebase-errors";
import { useDashboard } from "../_components/DashboardProvider";
import { formatDate, formatStatus, StatusBadge } from "../packages/page";

type ConsolidationRecord = {
  id: string;
  packageIds?: string[];
  status?: string;
  destinationCountry?: string;
  notes?: string;
  packedWeightKg?: number;
  chargeableWeightKg?: number;
  total?: number;
  currency?: string;
  createdAt?: unknown;
};

const eligibleStatuses = new Set(["received", "inspection", "stored"]);
const terminalStatuses = new Set(["completed", "rejected", "cancelled"]);

export default function ConsolidationsPage() {
  const { user, profile, packages, packagesLoading } = useDashboard();
  const [selected, setSelected] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [destination, setDestination] = useState(profile.country || "Australia");
  const [requests, setRequests] = useState<ConsolidationRecord[]>([]);
  const [loadingRequests, setLoadingRequests] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [cancelling, setCancelling] = useState("");
  const [confirmingCancel, setConfirmingCancel] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const requestQuery = query(collection(db, "consolidations"), where("userId", "==", user.uid));
    return onSnapshot(requestQuery, (snapshot) => {
      const records = snapshot.docs.map((item) => ({ id: item.id, ...item.data() } as ConsolidationRecord));
      setRequests(records);
      setLoadingRequests(false);
    }, (err) => {
      setError(friendlyFirebaseError(err));
      setLoadingRequests(false);
    });
  }, [user.uid]);

  const activeRequests = useMemo(() => requests.filter((item) => !terminalStatuses.has(item.status || "requested")), [requests]);
  const lockedPackageIds = useMemo(() => {
    const ids = new Set(activeRequests.flatMap((item) => item.packageIds || []));
    packages.forEach((item) => { if (item.consolidationRequestId && !terminalStatuses.has(item.consolidationStatus || "requested")) ids.add(item.id); });
    return ids;
  }, [activeRequests, packages]);
  const eligible = useMemo(() => packages.filter((item) => eligibleStatuses.has(item.status || "received")), [packages]);

  useEffect(() => {
    // Keep the local selection synchronized with parcel locks changed by live Firestore updates.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSelected((current) => current.filter((id) => !lockedPackageIds.has(id)));
  }, [lockedPackageIds]);

  function toggle(id: string) {
    if (lockedPackageIds.has(id)) return;
    setSelected((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (selected.length < 2) return setError("Choose at least two parcels that you want packed and shipped together.");
    if (selected.some((id) => lockedPackageIds.has(id))) return setError("One of these parcels is already included in another shipping request. Refresh and choose another parcel.");
    if (!user.emailVerified) return setError("Verify your email before asking us to pack and ship your parcels.");
    setSubmitting(true);
    try {
      const requestRef = doc(collection(db, "consolidations"));
      await runTransaction(db, async (transaction) => {
        const packageRefs = selected.map((id) => doc(db, "packages", id));
        const packageSnapshots = await Promise.all(packageRefs.map((packageRef) => transaction.get(packageRef)));
        packageSnapshots.forEach((snapshot) => {
          if (!snapshot.exists() || snapshot.data().userId !== user.uid) throw new Error("A selected parcel is not available for this account.");
          if (!eligibleStatuses.has(snapshot.data().status || "received")) throw new Error("A selected parcel is not ready to be shipped yet.");
          if (snapshot.data().consolidationRequestId) throw new Error("A selected parcel is already included in another shipping request.");
        });
        transaction.set(requestRef, {
          userId: user.uid,
          customerId: profile.customerId || "",
          packageIds: selected,
          destinationCountry: destination,
          notes: notes.trim(),
          status: "requested",
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        packageRefs.forEach((packageRef) => transaction.update(packageRef, {
          consolidationRequestId: requestRef.id,
          consolidationStatus: "requested",
          updatedAt: serverTimestamp(),
        }));
      });
      setSelected([]);
      setNotes("");
      setMessage("Request sent. We will pack these parcels together, measure the final box and send you the shipping price.");
    } catch (err) { setError(friendlyFirebaseError(err)); }
    finally { setSubmitting(false); }
  }

  async function cancelRequest(request: ConsolidationRecord) {
    setError(""); setMessage(""); setCancelling(request.id);
    try {
      await runTransaction(db, async (transaction) => {
        const requestRef = doc(db, "consolidations", request.id);
        const requestSnapshot = await transaction.get(requestRef);
        if (!requestSnapshot.exists() || requestSnapshot.data().userId !== user.uid) throw new Error("This request is no longer available.");
        if ((requestSnapshot.data().status || "requested") !== "requested") throw new Error("Only a pending request can be cancelled.");
        const packageRefs: DocumentReference[] = (requestSnapshot.data().packageIds || []).map((id: string) => doc(db, "packages", id));
        const packageSnapshots = await Promise.all(packageRefs.map((packageRef) => transaction.get(packageRef)));
        transaction.delete(requestRef);
        packageSnapshots.forEach((snapshot, index) => {
          if (snapshot.exists() && snapshot.data().consolidationRequestId === request.id) transaction.update(packageRefs[index], {
            consolidationRequestId: deleteField(),
            consolidationStatus: deleteField(),
            updatedAt: serverTimestamp(),
          });
        });
      });
      setConfirmingCancel("");
      setMessage("Shipping request cancelled. These parcels can now be selected again.");
    } catch (err) { setError(friendlyFirebaseError(err)); }
    finally { setCancelling(""); }
  }

  return (
    <div className="dash-content dashboard-page">
      <div className="page-heading"><div><span>ONE SIMPLE SHIPPING FLOW</span><h1>Combine parcels & pay</h1><p>Choose the orders you want together. We pack and measure one box, then your final price and payment button appear below.</p></div><Link className="button ghost" href="/dashboard/quotes"><Calculator aria-hidden="true" /> Calculate an estimate</Link></div>
      {(message || error) && <div className={`dashboard-notice ${error ? "error" : "success"}`} role={error ? "alert" : "status"}>{error || message}<button aria-label="Dismiss notification" onClick={() => { setError(""); setMessage(""); }}>×</button></div>}

      <section className="consolidation-layout">
        <form className="consolidation-builder" onSubmit={submit}>
          <div className="panel-title"><div><span>STEP 1</span><h2>Choose parcels to send together</h2></div><i>{selected.length} selected</i></div>
          {packagesLoading ? <div className="selection-loading"><span className="loader" /> Loading parcels that are ready…</div> : eligible.length ? <div className="package-selection">{eligible.map((item) => { const locked = lockedPackageIds.has(item.id); return <label className={`${selected.includes(item.id) ? "selected" : ""} ${locked ? "locked" : ""}`.trim()} key={item.id}><input type="checkbox" checked={selected.includes(item.id)} disabled={locked} onChange={() => toggle(item.id)} /><span className="check-box">{locked ? <LockKeyhole aria-hidden="true" /> : selected.includes(item.id) && <Check aria-hidden="true" />}</span><span className="selection-icon"><Package aria-hidden="true" /></span><span className="selection-copy"><strong>{item.storeName || item.description || "Parcel received in India"}</strong><small>{item.packageCode || item.trackingNumber || item.id.slice(0, 8).toUpperCase()} · {item.weightKg ? `${item.weightKg} kg` : "Weight pending"}</small>{locked && <em>Already included in another shipping request</em>}</span>{locked ? <i className="package-lock-badge">IN USE</i> : <StatusBadge status={item.status} />}</label>; })}</div> : <div className="selection-empty"><Combine aria-hidden="true" /><strong>Wait until at least two parcels arrive</strong><p>You currently have {eligible.length} parcel{eligible.length === 1 ? "" : "s"} ready in India. Return here when two or more orders have arrived.</p><Link href="/dashboard/packages">View My Parcels →</Link></div>}

          <div className="consolidation-fields"><label>Shipping destination<select value={destination} onChange={(event) => setDestination(event.target.value)}><option>Australia</option><option>New Zealand</option><option>United Kingdom</option><option>Canada</option><option>United States</option><option>Other</option></select></label><label>Packing instructions <span>(optional)</span><textarea value={notes} maxLength={500} onChange={(event) => setNotes(event.target.value)} placeholder="Example: remove shoe boxes, keep original garment packaging…" /></label></div>
          <div className="consolidation-submit"><div><Sparkles aria-hidden="true" /><p><strong>First combine, then pay</strong><span>We measure the final box and place the exact amount below. You are not charged when sending this request.</span></p></div><button className="button primary" disabled={submitting || selected.length < 2}>{submitting ? "Sending request…" : `Combine ${selected.length} parcels`}</button></div>
        </form>

        <aside className="consolidation-aside"><div><ShieldCheck aria-hidden="true" /><h2>Why send them together?</h2><p>Instead of paying to ship each order separately, we can safely place several orders into one international parcel.</p><ul><li><Check aria-hidden="true" /> Protective packing</li><li><Check aria-hidden="true" /> Extra packaging removed</li><li><Check aria-hidden="true" /> Final photos and weight</li><li><Check aria-hidden="true" /> See price before payment</li></ul></div></aside>
      </section>

      <section className="request-history">
        <div className="panel-title"><div><span>COMBINE & PAY</span><h2>Your shipping requests</h2></div></div>
        {loadingRequests ? <div className="selection-loading"><span className="loader" /> Loading requests…</div> : requests.length ? <div className="request-list">{requests.map((request) => {
          const readyToPay = request.status === "awaiting_payment" || Boolean(request.total);
          return <article key={request.id}><span className="request-icon"><Combine aria-hidden="true" /></span><div><strong>{request.packageIds?.length || 0} parcels packed together</strong><small>Requested {formatDate(request.createdAt)} · Sending to {request.destinationCountry}</small>{request.chargeableWeightKg ? <small>{request.chargeableWeightKg} kg to charge · {request.currency || "AUD"} {(request.total || 0).toFixed(2)}</small> : <small>We are packing and measuring your final box.</small>}</div><div className="request-actions"><i className={`status-badge status-${request.status || "requested"}`}>{formatStatus(request.status || "requested")}</i>{readyToPay ? <Link className="request-pay" href="/dashboard/quotes">Proceed & pay <ArrowRight aria-hidden="true" /></Link> : (request.status || "requested") === "requested" && (confirmingCancel === request.id ? <span className="cancel-confirm"><button type="button" onClick={() => cancelRequest(request)} disabled={cancelling === request.id}>{cancelling === request.id ? "Cancelling…" : "Yes, cancel"}</button><button type="button" onClick={() => setConfirmingCancel("")} disabled={cancelling === request.id}>Keep</button></span> : <button className="cancel-request" type="button" onClick={() => setConfirmingCancel(request.id)}><Trash2 aria-hidden="true" /> Cancel request</button>)}</div></article>;
        })}</div> : <div className="request-empty">You have not combined any parcels yet. Select two or more parcels above to begin.</div>}
      </section>
    </div>
  );
}
