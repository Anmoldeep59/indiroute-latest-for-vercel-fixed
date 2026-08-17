"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { PackagePlus, Search } from "lucide-react";
import { formatDate, StatusBadge } from "../../dashboard/packages/page";
import { useAdmin } from "../_components/AdminProvider";

export default function AdminPackagesPage() {
  const { packages, customers, loadingData, dataError } = useAdmin();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const shown = useMemo(() => packages.filter((item) => {
    const customer = customers.find((person) => person.id === item.userId);
    const text = `${item.packageCode || ""} ${item.storeName || ""} ${item.trackingNumber || ""} ${customer?.customerId || ""} ${customer?.fullName || ""}`.toLowerCase();
    return (status === "all" || item.status === status) && text.includes(search.trim().toLowerCase());
  }), [packages, customers, search, status]);

  return <div className="admin-content"><div className="admin-page-title"><div><span>WAREHOUSE INVENTORY</span><h2>All packages</h2><p>Search by parcel code, tracking, locker ID or customer name.</p></div><Link className="button primary" href="/admin/packages/new"><PackagePlus aria-hidden="true" /> Receive package</Link></div>{dataError && <div className="admin-alert error" role="alert">{dataError}</div>}<section className="admin-filters"><label><Search aria-hidden="true" /><span className="sr-only">Search packages</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search packages or customers" /></label><select aria-label="Filter package status" value={status} onChange={(event) => setStatus(event.target.value)}><option value="all">All statuses</option><option value="received">Received</option><option value="inspection">Inspection</option><option value="stored">Stored</option><option value="action_required">Action required</option><option value="packing">Packing</option><option value="awaiting_payment">Awaiting payment</option><option value="ready_to_ship">Ready to ship</option><option value="shipped">Shipped</option><option value="in_transit">In transit</option><option value="delivered">Delivered</option><option value="exception">Exception</option></select><span>{shown.length} package{shown.length === 1 ? "" : "s"}</span></section><section className="admin-table-panel package-inventory">{loadingData ? <div className="admin-table-empty"><span className="loader" /><strong>Loading packages…</strong></div> : shown.length ? <div className="admin-package-rows admin-inventory-rows">{shown.map((item) => { const customer = customers.find((person) => person.id === item.userId); return <Link href={`/admin/packages/${item.id}`} key={item.id}><div><strong>{item.packageCode || item.id.slice(0,8).toUpperCase()}</strong><small>{item.storeName || "Unknown sender"}</small></div><div><strong>{customer?.customerId || item.customerId || "No locker"}</strong><small>{customer?.fullName || customer?.email || "Customer"}</small></div><div><strong>{item.trackingNumber || "No tracking"}</strong><small>{formatDate(item.receivedAt)}</small></div><div><strong>{item.weightKg ? `${item.weightKg} kg` : "Pending"}</strong><small>{item.itemCount || 1} item(s)</small></div><StatusBadge status={item.status} /></Link>; })}</div> : <div className="admin-table-empty"><Search aria-hidden="true" /><strong>No matching packages</strong><p>Change the search or status filter.</p></div>}</section></div>;
}
