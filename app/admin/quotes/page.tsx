"use client";

import { FormEvent, useMemo, useState } from "react";
import { collection, doc, serverTimestamp, writeBatch } from "firebase/firestore";
import { CheckCircle2, FilePlus2, FileText, Save, Send } from "lucide-react";
import { db } from "../../../lib/firebase";
import { friendlyFirebaseError } from "../../../lib/firebase-errors";
import { sendNotification } from "../../../lib/notify-client";
import { calculateShippingEstimate, formatInr, shippingDestinations, shippingServices, type ShippingDestination, type ShippingSpeed } from "../../../lib/shipping-estimate";
import { formatDate, formatStatus, StatusBadge } from "../../dashboard/packages/page";
import { AdminShippingQuote, useAdmin } from "../_components/AdminProvider";

const quoteStatuses = ["pending", "accepted", "payment_pending", "paid", "expired", "cancelled"];

export default function AdminQuotesPage() {
  const { user, customers, packages, consolidations, shippingQuotes, dataError } = useAdmin();
  const [customerId, setCustomerId] = useState("");
  const [referenceType, setReferenceType] = useState("package");
  const [referenceId, setReferenceId] = useState("");
  const [destination, setDestination] = useState<ShippingDestination>("Australia");
  const [service, setService] = useState<ShippingSpeed>("standard");
  const [weight, setWeight] = useState(1);
  const [length, setLength] = useState(20);
  const [width, setWidth] = useState(20);
  const [height, setHeight] = useState(20);
  const [validUntil, setValidUntil] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [savingStatus, setSavingStatus] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const customerPackages = useMemo(() => packages.filter((item) => item.userId === customerId), [packages, customerId]);
  const customerConsolidations = useMemo(() => consolidations.filter((item) => item.userId === customerId), [consolidations, customerId]);
  const references = referenceType === "package" ? customerPackages.map((item) => ({ id: item.id, label: `${item.packageCode || item.id.slice(0, 8).toUpperCase()} · ${item.storeName || "Package"}` })) : customerConsolidations.map((item) => ({ id: item.id, label: `${item.packageIds?.length || 0} packages · ${item.destinationCountry || "Destination pending"}` }));
  const automaticPrice = calculateShippingEstimate(destination, weight, service, { length, width, height });

  async function createQuote(event: FormEvent) {
    event.preventDefault(); setError(""); setMessage("");
    const customer = customers.find((item) => item.id === customerId);
    const reference = references.find((item) => item.id === referenceId);
    if (!customer || !reference) return setError("Choose a customer and one of their package or consolidation records.");
    if ([weight, length, width, height].some((value) => !Number.isFinite(value) || value <= 0)) return setError("Enter weight, length, width and height greater than zero.");
    if (!automaticPrice.available) return setError("Automatic pricing supports parcels up to 30 kg chargeable weight.");
    setSubmitting(true);
    try {
      const quoteRef = doc(collection(db, "shippingQuotes"));
      const batch = writeBatch(db);
      batch.set(quoteRef, { userId: customer.id, customerId: customer.customerId || "", referenceType, referenceId, referenceLabel: reference.label, destinationCountry: destination, carrier: "IndiRoute", serviceCode: service, serviceName: `${automaticPrice.service.name} · ${automaticPrice.service.tier}`, currency: "INR", carrierNet: automaticPrice.carrierNet, markupRate: automaticPrice.markupRate, markupAmount: automaticPrice.markupAmount, shippingCost: automaticPrice.shippingCost, handlingFee: automaticPrice.handlingFee, gstRate: automaticPrice.gstRate, gstAmount: automaticPrice.gstAmount, total: automaticPrice.total, actualWeightKg: weight, volumetricWeightKg: automaticPrice.volumetricWeightKg, chargeableWeightKg: automaticPrice.chargeableWeightKg, packedDimensions: { length, width, height }, etaMinDays: automaticPrice.service.etaMin, etaMaxDays: automaticPrice.service.etaMax, validUntil, notes: notes.trim() || `Automatic INR price includes 13% markup, ₹199 handling and 18% GST. Destination customs duty is not included.`, status: "pending", createdAt: serverTimestamp(), updatedAt: serverTimestamp(), createdBy: user.uid });
      batch.set(doc(collection(db, "auditLogs")), { actorId: user.uid, action: "shipping_quote.created", entityType: "shippingQuote", entityId: quoteRef.id, customerUserId: customer.id, total: automaticPrice.total, currency: "INR", createdAt: serverTimestamp() });
      await batch.commit();
      if (customer.email) {
        await sendNotification("quote_ready", {
          name: customer.fullName,
          customerId: customer.customerId,
          referenceLabel: reference.label,
          totalLabel: formatInr(automaticPrice.total),
          serviceName: `${automaticPrice.service.name} · ${automaticPrice.service.tier}`,
          chargeableWeightKg: automaticPrice.chargeableWeightKg,
          quoteId: quoteRef.id,
          payUrl: `${process.env.NEXT_PUBLIC_APP_URL || "https://indiroute.co"}/dashboard/quotes/${quoteRef.id}`,
        }, customer.email);
      }
      setReferenceId(""); setNotes(""); setMessage(`Automatic ${formatInr(automaticPrice.total)} quote created for ${customer.fullName || customer.email || customer.customerId}.`);
    } catch (err) { setError(friendlyFirebaseError(err)); }
    finally { setSubmitting(false); }
  }

  async function updateStatus(item: AdminShippingQuote, status: string) {
    setSavingStatus(item.id); setError(""); setMessage("");
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, "shippingQuotes", item.id), { status, updatedAt: serverTimestamp(), updatedBy: user.uid });
      batch.set(doc(collection(db, "auditLogs")), { actorId: user.uid, action: "shipping_quote.status_updated", entityType: "shippingQuote", entityId: item.id, customerUserId: item.userId, fromStatus: item.status || "pending", toStatus: status, createdAt: serverTimestamp() });
      await batch.commit(); setMessage(`Quote updated to ${formatStatus(status)}.`);
    } catch (err) { setError(friendlyFirebaseError(err)); }
    finally { setSavingStatus(""); }
  }

  return <div className="admin-content"><div className="admin-page-title"><div><span>FINAL PACKED PRICE</span><h2>Shipping quotes</h2><p>Create customer-specific quotes from measured packages or completed consolidations.</p></div></div>{(message || error || dataError) && <div className={`admin-alert ${error || dataError ? "error" : "success"}`} role={error || dataError ? "alert" : "status"}>{error || dataError || message}</div>}
    <form className="admin-quote-form" onSubmit={createQuote}><div className="admin-panel-heading"><span><FilePlus2 aria-hidden="true" /></span><div><h2>Automatic shipping quote</h2><p>Enter the packed measurements. The route, markup, handling, GST and INR total calculate automatically.</p></div></div><div className="admin-form-grid"><label>Customer<select required value={customerId} onChange={(event) => { setCustomerId(event.target.value); setReferenceId(""); }}><option value="">Select customer…</option>{customers.map((item) => <option value={item.id} key={item.id}>{item.customerId || "No locker"} — {item.fullName || item.email}</option>)}</select></label><label>Quote for<select value={referenceType} onChange={(event) => { setReferenceType(event.target.value); setReferenceId(""); }}><option value="package">Single package</option><option value="consolidation">Combined parcel</option></select></label><label className="full">Package or combined parcel<select required value={referenceId} onChange={(event) => setReferenceId(event.target.value)}><option value="">{customerId ? "Select record…" : "Choose a customer first"}</option>{references.map((item) => <option value={item.id} key={item.id}>{item.label}</option>)}</select></label><label>Destination<select value={destination} onChange={(event) => setDestination(event.target.value as ShippingDestination)}>{Object.keys(shippingDestinations).map((country) => <option value={country} key={country}>{country}</option>)}</select></label><label>Service<select value={service} onChange={(event) => setService(event.target.value as ShippingSpeed)}><option value="economy">{shippingServices.economy.name} · Economy</option><option value="standard">{shippingServices.standard.name} · Standard</option><option value="express" disabled>{shippingServices.express.name} · Coming soon</option></select></label></div><div className="admin-form-grid metrics quote-metrics"><label>Actual weight (kg)<input type="number" min="0.1" step="0.1" value={weight} onChange={(event) => setWeight(Number(event.target.value))} /></label><label>Length (cm)<input type="number" min="1" step="0.1" value={length} onChange={(event) => setLength(Number(event.target.value))} /></label><label>Width (cm)<input type="number" min="1" step="0.1" value={width} onChange={(event) => setWidth(Number(event.target.value))} /></label><label>Height (cm)<input type="number" min="1" step="0.1" value={height} onChange={(event) => setHeight(Number(event.target.value))} /></label>{automaticPrice.available ? <><div className="admin-quote-total"><small>Chargeable</small><strong>{automaticPrice.chargeableWeightKg} kg</strong></div><div className="admin-quote-total"><small>Shipping + 13%</small><strong>{formatInr(automaticPrice.shippingCost)}</strong></div><div className="admin-quote-total"><small>Handling + GST</small><strong>{formatInr(automaticPrice.handlingFee + automaticPrice.gstAmount)}</strong></div><div className="admin-quote-total"><small>Final INR total</small><strong>{formatInr(automaticPrice.total)}</strong></div></> : <div className="admin-alert error">Over 30 kg needs a manual carrier quote.</div>}<label>Valid until<input type="date" value={validUntil} onChange={(event) => setValidUntil(event.target.value)} /></label><label className="full">Customer note<textarea maxLength={500} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Optional customs, insurance or delivery note…" /></label></div><div className="admin-quote-submit"><div><Send aria-hidden="true" /><span><strong>Publish automatic INR price</strong><small>The customer can review it and select Proceed & pay.</small></span></div><button className="button" disabled={submitting || !automaticPrice.available}>{submitting ? "Creating…" : "Create shipping quote"}</button></div></form>
    <section className="admin-quote-list"><div className="admin-panel-title"><div><span>QUOTE REGISTER</span><h2>Recent quotes</h2></div></div>{shippingQuotes.length ? shippingQuotes.map((item) => { const customer = customers.find((person) => person.id === item.userId); return <article key={item.id}><span><FileText aria-hidden="true" /></span><div><strong>{item.referenceLabel || "Warehouse shipment"}</strong><small>{customer?.customerId || item.customerId || "Customer"} · {customer?.fullName || customer?.email || item.userId}</small></div><div><strong>{item.currency === "INR" ? formatInr(item.total || 0) : `${item.currency || "INR"} ${(item.total || 0).toFixed(2)}`}</strong><small>{item.serviceName || item.carrier || "IndiRoute"} · {formatDate(item.createdAt)}</small></div><StatusBadge status={item.status || "pending"} /><label><span className="sr-only">Update quote status</span><select disabled={savingStatus === item.id} value={item.status || "pending"} onChange={(event) => updateStatus(item, event.target.value)}>{quoteStatuses.map((status) => <option value={status} key={status}>{formatStatus(status)}</option>)}</select></label><Save aria-hidden="true" /></article>; }) : <div className="admin-table-empty"><CheckCircle2 aria-hidden="true" /><strong>No shipping quotes yet</strong><p>Create the first quote after a package has its final weight.</p></div>}</section>
  </div>;
}
