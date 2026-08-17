"use client";

import { useMemo, useState } from "react";
import { collection, deleteField, doc, runTransaction, serverTimestamp } from "firebase/firestore";
import { Calculator, CheckCircle2, Combine, Package, Ruler, Save } from "lucide-react";
import { db } from "../../../lib/firebase";
import { friendlyFirebaseError } from "../../../lib/firebase-errors";
import { sendNotification } from "../../../lib/notify-client";
import { calculateShippingEstimate, formatInr, normalizeDestination, PRICING_RULES, shippingServices, type ShippingSpeed } from "../../../lib/shipping-estimate";
import { formatDate, formatStatus } from "../../dashboard/packages/page";
import { AdminConsolidation, useAdmin } from "../_components/AdminProvider";

const statuses = ["requested", "reviewing", "packing", "awaiting_payment", "ready_to_ship", "completed", "rejected"];
const terminalStatuses = new Set(["completed", "rejected"]);
type MeasurementDraft = { weight: number; length: number; width: number; height: number; service: ShippingSpeed };

export default function AdminConsolidationsPage() {
  const { user, consolidations, customers, packages, dataError } = useAdmin();
  const [filter, setFilter] = useState("active");
  const [saving, setSaving] = useState("");
  const [savingMeasurements, setSavingMeasurements] = useState("");
  const [drafts, setDrafts] = useState<Record<string, Partial<MeasurementDraft>>>({});
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const shown = useMemo(() => consolidations.filter((item) => filter === "all" || (filter === "active" ? !terminalStatuses.has(item.status || "requested") : item.status === filter)), [consolidations, filter]);

  function draftFor(item: AdminConsolidation): MeasurementDraft {
    return { weight: item.packedWeightKg || 0, length: item.packedDimensions?.length || 0, width: item.packedDimensions?.width || 0, height: item.packedDimensions?.height || 0, service: item.serviceCode === "economy" ? "economy" : "standard", ...drafts[item.id] };
  }

  function changeDraft(itemId: string, field: keyof MeasurementDraft, value: number | string) {
    setDrafts((current) => ({ ...current, [itemId]: { ...current[itemId], [field]: value } }));
  }

  async function updateStatus(item: AdminConsolidation, nextStatus: string) {
    setSaving(item.id); setError(""); setMessage("");
    try {
      await runTransaction(db, async (transaction) => {
        const packageRefs = (item.packageIds || []).map((id) => doc(db, "packages", id));
        const packageSnapshots = await Promise.all(packageRefs.map((packageRef) => transaction.get(packageRef)));
        const isTerminal = terminalStatuses.has(nextStatus);
        packageSnapshots.forEach((snapshot, index) => {
          if (!snapshot.exists()) return;
          const currentLock = snapshot.data().consolidationRequestId;
          if (!isTerminal && currentLock && currentLock !== item.id) throw new Error("A parcel in this request is already locked by another consolidation.");
          if (isTerminal && currentLock === item.id) transaction.update(packageRefs[index], { consolidationRequestId: deleteField(), consolidationStatus: deleteField(), updatedAt: serverTimestamp() });
          if (!isTerminal) transaction.update(packageRefs[index], { consolidationRequestId: item.id, consolidationStatus: nextStatus, updatedAt: serverTimestamp() });
        });
        transaction.update(doc(db, "consolidations", item.id), { status: nextStatus, updatedAt: serverTimestamp(), updatedBy: user.uid });
        transaction.set(doc(collection(db, "auditLogs")), { actorId: user.uid, action: "consolidation.status_updated", entityType: "consolidation", entityId: item.id, customerUserId: item.userId, fromStatus: item.status || "requested", toStatus: nextStatus, createdAt: serverTimestamp() });
      });
      setMessage(`Request ${item.id.slice(0, 7).toUpperCase()} updated to ${formatStatus(nextStatus)}.`);
    } catch (err) { setError(friendlyFirebaseError(err)); }
    finally { setSaving(""); }
  }

  async function saveMeasurements(item: AdminConsolidation) {
    const draft = draftFor(item);
    setError(""); setMessage("");
    if ([draft.weight, draft.length, draft.width, draft.height].some((value) => !Number.isFinite(value) || value <= 0)) return setError("Enter a packed weight and all three dimensions greater than zero.");
    const destination = normalizeDestination(item.destinationCountry);
    if (!destination) return setError("This request needs one of the supported destinations: Australia, New Zealand, United Kingdom, Canada or United States.");
    const price = calculateShippingEstimate(destination, draft.weight, draft.service, { length: draft.length, width: draft.width, height: draft.height });
    if (!price.available) return setError("Automatic pricing supports parcels up to 30 kg chargeable weight. Contact the carrier for a manual heavy-parcel quote.");
    const quoteRef = doc(db, "shippingQuotes", `consolidation-${item.id}`);
    setSavingMeasurements(item.id);
    try {
      await runTransaction(db, async (transaction) => {
        const quoteSnapshot = await transaction.get(quoteRef);
        if (quoteSnapshot.exists() && quoteSnapshot.data().status === "paid") throw new Error("This quote is already paid and cannot be recalculated.");
        transaction.update(doc(db, "consolidations", item.id), { packedWeightKg: draft.weight, packedDimensions: { length: draft.length, width: draft.width, height: draft.height }, volumetricDivisor: PRICING_RULES.volumetricDivisor, volumetricWeightKg: price.volumetricWeightKg, chargeableWeightKg: price.chargeableWeightKg, serviceCode: draft.service, serviceName: price.service.name, carrierNet: price.carrierNet, markupRate: price.markupRate, markupAmount: price.markupAmount, handlingFee: price.handlingFee, gstRate: price.gstRate, gstAmount: price.gstAmount, shippingCost: price.shippingCost, total: price.total, currency: "INR", quoteId: quoteRef.id, status: "awaiting_payment", measuredAt: serverTimestamp(), updatedAt: serverTimestamp(), updatedBy: user.uid });
        (item.packageIds || []).forEach((packageId) => transaction.update(doc(db, "packages", packageId), { consolidationRequestId: item.id, consolidationStatus: "awaiting_payment", updatedAt: serverTimestamp() }));
        transaction.set(quoteRef, { userId: item.userId, customerId: item.customerId || "", referenceType: "consolidation", referenceId: item.id, referenceLabel: `${item.packageIds?.length || 0} parcels packed together · ${destination}`, destinationCountry: destination, carrier: "IndiRoute", serviceCode: draft.service, serviceName: `${price.service.name} · ${price.service.tier}`, currency: "INR", carrierNet: price.carrierNet, markupRate: price.markupRate, markupAmount: price.markupAmount, shippingCost: price.shippingCost, handlingFee: price.handlingFee, gstRate: price.gstRate, gstAmount: price.gstAmount, total: price.total, actualWeightKg: draft.weight, volumetricWeightKg: price.volumetricWeightKg, chargeableWeightKg: price.chargeableWeightKg, packedDimensions: { length: draft.length, width: draft.width, height: draft.height }, volumetricDivisor: PRICING_RULES.volumetricDivisor, etaMinDays: price.service.etaMin, etaMaxDays: price.service.etaMax, validUntil: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10), notes: `Automatic INR price using ${price.chargeableWeightKg} kg chargeable weight. Includes 13% markup, ₹199 handling and 18% GST. Destination customs duty is not included.`, status: "pending", updatedAt: serverTimestamp(), updatedBy: user.uid, ...(quoteSnapshot.exists() ? {} : { createdAt: serverTimestamp(), createdBy: user.uid }) }, { merge: true });
        transaction.set(doc(collection(db, "auditLogs")), { actorId: user.uid, action: "consolidation.measured_and_quoted", entityType: "consolidation", entityId: item.id, customerUserId: item.userId, chargeableWeightKg: price.chargeableWeightKg, total: price.total, currency: "INR", createdAt: serverTimestamp() });
      });
      setMessage(`Automatic quote published: ${formatInr(price.total)} using ${price.chargeableWeightKg} kg chargeable weight.`);
      const quotedCustomer = customers.find((person) => person.id === item.userId);
      if (quotedCustomer?.email) {
        await sendNotification("quote_ready", {
          name: quotedCustomer.fullName,
          customerId: quotedCustomer.customerId || item.customerId,
          referenceLabel: `${item.packageIds?.length || 0} parcels packed together`,
          totalLabel: formatInr(price.total),
          serviceName: `${price.service.name} · ${price.service.tier}`,
          chargeableWeightKg: price.chargeableWeightKg,
          quoteId: quoteRef.id,
          payUrl: `${process.env.NEXT_PUBLIC_APP_URL || "https://indiroute.co"}/dashboard/quotes/${quoteRef.id}`,
        }, quotedCustomer.email);
      }
    } catch (err) { setError(friendlyFirebaseError(err)); }
    finally { setSavingMeasurements(""); }
  }

  return <div className="admin-content"><div className="admin-page-title"><div><span>PACKING WORKFLOW</span><h2>Consolidation requests</h2><p>Record final measurements, calculate chargeable weight and publish the customer’s shipping amount.</p></div></div>{(message || error || dataError) && <div className={`admin-alert ${error || dataError ? "error" : "success"}`} role={error || dataError ? "alert" : "status"}>{error || dataError || message}</div>}<div className="admin-filter-tabs" role="group" aria-label="Consolidation filters"><button className={filter === "active" ? "active" : ""} onClick={() => setFilter("active")}>Active</button><button className={filter === "requested" ? "active" : ""} onClick={() => setFilter("requested")}>New requests</button><button className={filter === "completed" ? "active" : ""} onClick={() => setFilter("completed")}>Completed</button><button className={filter === "all" ? "active" : ""} onClick={() => setFilter("all")}>All</button></div><section className="admin-consolidation-list">{shown.length ? shown.map((item) => {
    const customer = customers.find((person) => person.id === item.userId); const included = packages.filter((parcel) => item.packageIds?.includes(parcel.id)); const draft = draftFor(item); const destination = normalizeDestination(item.destinationCountry); const price = destination ? calculateShippingEstimate(destination, draft.weight || 0.5, draft.service, { length: draft.length, width: draft.width, height: draft.height }) : null;
    return <article key={item.id}><header><span><Combine aria-hidden="true" /></span><div><strong>{customer?.customerId || item.customerId || "Customer"}</strong><small>{customer?.fullName || customer?.email || item.userId}</small></div><i>{formatDate(item.createdAt)}</i></header><div className="admin-consolidation-packages"><span>{included.length || item.packageIds?.length || 0} packages</span>{included.length ? included.map((parcel) => <div key={parcel.id}><Package aria-hidden="true" /><strong>{parcel.packageCode || parcel.id.slice(0,7).toUpperCase()}</strong><small>{parcel.storeName || "Package"} · {parcel.weightKg ? `${parcel.weightKg} kg` : "weight pending"}</small></div>) : <p>Package details will appear when the selected records are available.</p>}</div>{item.notes && <div className="admin-request-note"><strong>Customer instructions</strong><p>{item.notes}</p></div>}<section className="consolidation-measurements"><div className="measurement-heading"><span><Ruler aria-hidden="true" /></span><div><strong>Final packed measurements</strong><small>Enter four measurements; IndiRoute calculates the complete INR price automatically.</small></div></div><div className="measurement-grid"><label>Actual weight (kg)<input type="number" min="0" step="0.01" value={draft.weight || ""} onChange={(event) => changeDraft(item.id, "weight", Number(event.target.value))} /></label><label>Length (cm)<input type="number" min="0" step="0.1" value={draft.length || ""} onChange={(event) => changeDraft(item.id, "length", Number(event.target.value))} /></label><label>Width (cm)<input type="number" min="0" step="0.1" value={draft.width || ""} onChange={(event) => changeDraft(item.id, "width", Number(event.target.value))} /></label><label>Height (cm)<input type="number" min="0" step="0.1" value={draft.height || ""} onChange={(event) => changeDraft(item.id, "height", Number(event.target.value))} /></label><label>Service<select value={draft.service} onChange={(event) => changeDraft(item.id, "service", event.target.value)}><option value="economy">{shippingServices.economy.name} · Economy (16–21 days)</option><option value="standard">{shippingServices.standard.name} · Standard (12–15 days)</option><option value="express" disabled>{shippingServices.express.name} · Express (coming soon)</option></select></label><label>Currency<input value="INR — automatic" disabled /></label></div>{price?.available ? <div className="measurement-calculation"><div><small>Volumetric</small><strong>{price.volumetricWeightKg.toFixed(2)} kg</strong></div><div><small>Chargeable</small><strong>{price.chargeableWeightKg.toFixed(2)} kg</strong></div><div><small>Shipping + 13%</small><strong>{formatInr(price.shippingCost)}</strong></div><div><small>Handling + GST</small><strong>{formatInr(price.handlingFee + price.gstAmount)}</strong></div><div className="measurement-total"><Calculator aria-hidden="true" /><span><small>Customer total</small><strong>{formatInr(price.total)}</strong></span></div><button type="button" onClick={() => saveMeasurements(item)} disabled={savingMeasurements === item.id}>{savingMeasurements === item.id ? "Publishing…" : "Save & publish amount"}</button></div> : <div className="admin-alert error">{destination ? "Automatic pricing supports up to 30 kg chargeable weight." : "Choose a supported destination before pricing."}</div>}</section><footer><div><small>Destination</small><strong>{item.destinationCountry || "Not set"}</strong></div><label>Status<select value={item.status || "requested"} disabled={saving === item.id} onChange={(event) => updateStatus(item, event.target.value)}>{statuses.map((status) => <option value={status} key={status}>{formatStatus(status)}</option>)}</select></label><button className="admin-status-save" disabled><Save aria-hidden="true" /> Auto-saves</button></footer></article>;
  }) : <div className="admin-table-empty standalone"><CheckCircle2 aria-hidden="true" /><strong>No requests in this view</strong><p>New customer consolidation requests will appear automatically.</p></div>}</section></div>;
}
