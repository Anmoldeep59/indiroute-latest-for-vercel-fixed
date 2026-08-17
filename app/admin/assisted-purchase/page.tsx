"use client";

import { FormEvent, useState } from "react";
import { collection, doc, serverTimestamp, writeBatch } from "firebase/firestore";
import { CheckCircle2, ExternalLink, IndianRupee, Save, ShoppingBag } from "lucide-react";
import { db } from "../../../lib/firebase";
import { friendlyFirebaseError } from "../../../lib/firebase-errors";
import { sendNotification } from "../../../lib/notify-client";
import { formatDate, formatStatus } from "../../dashboard/packages/page";
import { AdminAssistedPurchase, useAdmin } from "../_components/AdminProvider";

const statuses = ["requested", "checking", "estimated", "approved", "purchased", "received_at_warehouse", "cancelled"];

function CostEditor({ item, onSaved }: { item: AdminAssistedPurchase; onSaved: (message: string) => void }) {
  const { user, customers } = useAdmin();
  const [productCost, setProductCost] = useState(item.productCostInr || 0);
  const [shipping, setShipping] = useState(item.domesticShippingInr || 0);
  const [serviceFee, setServiceFee] = useState(item.serviceFeeInr || 0);
  const [status, setStatus] = useState(item.status || "requested");
  const [note, setNote] = useState(item.adminNote || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const total = productCost + shipping + serviceFee;

  async function save(event: FormEvent) {
    event.preventDefault(); setSaving(true); setError("");
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, "assistedPurchases", item.id), { productCostInr: productCost, domesticShippingInr: shipping, serviceFeeInr: serviceFee, totalInr: total, status, adminNote: note.trim(), updatedAt: serverTimestamp(), updatedBy: user.uid });
      batch.set(doc(collection(db, "auditLogs")), { actorId: user.uid, action: "assisted_purchase.updated", entityType: "assistedPurchase", entityId: item.id, customerUserId: item.userId, toStatus: status, totalInr: total, createdAt: serverTimestamp() });
      await batch.commit();
      const customer = customers.find((person) => person.id === item.userId);
      if (customer?.email) {
        await sendNotification("assisted_estimate", {
          name: customer.fullName,
          customerId: customer.customerId || item.customerId,
          productName: item.productName,
          totalLabel: `₹${total.toLocaleString("en-IN")}`,
          status,
          statusLabel: formatStatus(status),
          adminNote: note.trim(),
        }, customer.email);
      }
      onSaved(`${item.productName || "Purchase request"} saved with a ₹${total.toLocaleString("en-IN")} estimate.`);
    } catch (err) { setError(friendlyFirebaseError(err)); }
    finally { setSaving(false); }
  }

  return <form className="admin-purchase-card" onSubmit={save}>
    <header><span><ShoppingBag aria-hidden="true" /></span><div><strong>{item.productName || "Product request"}</strong><small>{item.quantity || 1} item{item.quantity === 1 ? "" : "s"} · {formatDate(item.createdAt)}</small></div><a href={item.productUrl} target="_blank" rel="noreferrer"><ExternalLink aria-hidden="true" /> Open product</a></header>
    <div className="admin-purchase-meta"><div><small>Customer request</small><p>{[item.color && `Colour: ${item.color}`, item.size && `Size: ${item.size}`, item.instructions].filter(Boolean).join(" · ") || "No extra instructions"}</p></div></div>
    <div className="admin-cost-grid"><label>Product cost (INR)<input type="number" min="0" step="1" value={productCost} onChange={(event) => setProductCost(Number(event.target.value))} /></label><label>India delivery (INR)<input type="number" min="0" step="1" value={shipping} onChange={(event) => setShipping(Number(event.target.value))} /></label><label>Service fee (INR)<input type="number" min="0" step="1" value={serviceFee} onChange={(event) => setServiceFee(Number(event.target.value))} /></label><div className="admin-cost-total"><small>Customer estimate</small><strong><IndianRupee aria-hidden="true" />{total.toLocaleString("en-IN")}</strong></div></div>
    <div className="admin-purchase-footer"><label>Status<select value={status} onChange={(event) => setStatus(event.target.value)}>{statuses.map((value) => <option value={value} key={value}>{formatStatus(value)}</option>)}</select></label><label>Message to customer<input maxLength={300} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Availability, alternative, payment instruction…" /></label><button className="button admin-save" disabled={saving}><Save aria-hidden="true" /> {saving ? "Saving…" : "Save estimate"}</button></div>
    {error && <div className="admin-alert error" role="alert">{error}</div>}
  </form>;
}

export default function AdminAssistedPurchasePage() {
  const { assistedPurchases, customers, dataError } = useAdmin();
  const [filter, setFilter] = useState("active");
  const [message, setMessage] = useState("");
  const shown = assistedPurchases.filter((item) => filter === "all" || (filter === "active" ? !["received_at_warehouse", "cancelled"].includes(item.status || "requested") : item.status === filter));
  return <div className="admin-content"><div className="admin-page-title"><div><span>INDIA BUYING DESK</span><h2>Assisted purchases</h2><p>Verify product links, prepare a transparent INR estimate and keep the customer updated.</p></div></div>{(message || dataError) && <div className={`admin-alert ${dataError ? "error" : "success"}`} role={dataError ? "alert" : "status"}>{dataError || message}</div>}<div className="admin-filter-tabs" role="group" aria-label="Purchase request filters"><button className={filter === "active" ? "active" : ""} onClick={() => setFilter("active")}>Active</button><button className={filter === "requested" ? "active" : ""} onClick={() => setFilter("requested")}>New requests</button><button className={filter === "estimated" ? "active" : ""} onClick={() => setFilter("estimated")}>Estimated</button><button className={filter === "all" ? "active" : ""} onClick={() => setFilter("all")}>All</button></div><section className="admin-purchase-list">{shown.length ? shown.map((item) => { const customer = customers.find((person) => person.id === item.userId); return <div key={item.id}><div className="admin-purchase-customer"><strong>{customer?.customerId || item.customerId || "Customer"}</strong><span>{customer?.fullName || customer?.email || item.userId}</span></div><CostEditor item={item} onSaved={setMessage} /></div>; }) : <div className="admin-table-empty standalone"><CheckCircle2 aria-hidden="true" /><strong>No requests in this view</strong><p>New assisted purchase links will appear automatically.</p></div>}</section></div>;
}
