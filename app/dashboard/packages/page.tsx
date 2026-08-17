"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Box, Combine, Package, Search, ShieldCheck } from "lucide-react";
import { PackageRecord, useDashboard } from "../_components/DashboardProvider";

const filters = [
  { value: "all", label: "All parcels" },
  { value: "stored", label: "At India address" },
  { value: "action", label: "Action needed" },
  { value: "shipping", label: "Shipping" },
];

const statusGroups: Record<string, string[]> = {
  stored: ["received", "inspection", "stored"],
  action: ["action_required", "awaiting_payment"],
  shipping: ["packing", "packed", "ready_to_ship", "shipped", "in_transit", "customs", "out_for_delivery", "delivered"],
};

export default function PackagesPage() {
  const { packages, packagesLoading, dataError } = useDashboard();
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");

  const shown = useMemo(() => packages.filter((item) => {
    const matchesFilter = filter === "all" || statusGroups[filter]?.includes(item.status || "received");
    const text = `${item.packageCode || ""} ${item.storeName || ""} ${item.trackingNumber || ""} ${item.description || ""}`.toLowerCase();
    return matchesFilter && text.includes(search.trim().toLowerCase());
  }), [packages, filter, search]);

  return (
    <div className="dash-content dashboard-page">
      <div className="page-heading"><div><span>ORDERS RECEIVED IN INDIA</span><h1>My parcels</h1><p>When an Indian store delivers your order to IndiRoute, it appears here with its photos, weight and next step.</p></div><Link className="button primary" href="/dashboard/consolidations"><Combine aria-hidden="true" /> Combine & pay</Link></div>
      {dataError && <div className="dashboard-notice error" role="alert">{dataError}</div>}

      <section className="package-toolbar" aria-label="Package filters">
        <div className="filter-pills">{filters.map((item) => <button className={filter === item.value ? "active" : ""} onClick={() => setFilter(item.value)} aria-pressed={filter === item.value} key={item.value}>{item.label}{item.value === "all" && <i>{packages.length}</i>}</button>)}</div>
        <label className="package-search"><Search aria-hidden="true" /><span className="sr-only">Search packages</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search store, ID or tracking" /></label>
      </section>

      {packagesLoading ? <PackageSkeleton /> : shown.length ? <section className="package-list" aria-live="polite">{shown.map((item) => <PackageCard item={item} key={item.id} />)}</section> : packages.length ? <section className="filter-empty"><Search aria-hidden="true" /><h2>No matching parcels</h2><p>Try another status filter or clear your search.</p><button onClick={() => { setSearch(""); setFilter("all"); }}>Clear filters</button></section> : <section className="packages-empty"><span><Package aria-hidden="true" /></span><h2>No orders have arrived yet</h2><p>Copy your India address, use it on an Indian shopping website, and wait for the store to deliver. We will add the parcel here after it arrives.</p><div><article><Box aria-hidden="true" /><strong>Use your India address</strong><small>Paste it at the Indian store’s checkout and include your IND number.</small></article><article><ShieldCheck aria-hidden="true" /><strong>We check and photograph it</strong><small>You will see what arrived before choosing what to ship.</small></article><article><Combine aria-hidden="true" /><strong>Send orders together</strong><small>Select two or more parcels and we will pack them into one box.</small></article></div><Link className="button primary" href="/dashboard#address">Copy my India address <ArrowRight aria-hidden="true" /></Link></section>}
    </div>
  );
}

function PackageCard({ item }: { item: PackageRecord }) {
  const received = formatDate(item.receivedAt ?? item.createdAt);
  const freeUntil = formatDate(item.storageFreeUntil);
  return <Link className="package-card" href={`/dashboard/packages/${item.id}`}><span className="package-card-icon"><Package aria-hidden="true" /></span><div className="package-card-main"><div><span>{item.packageCode || `IR-${item.id.slice(0, 7).toUpperCase()}`}</span><StatusBadge status={item.status} /></div><h2>{item.storeName || item.description || "Warehouse package"}</h2><p>{item.itemCount ? `${item.itemCount} item${item.itemCount === 1 ? "" : "s"}` : "Item count pending"} · {item.weightKg ? `${item.weightKg} kg` : "Weight pending"}</p></div><dl><div><dt>Received</dt><dd>{received}</dd></div><div><dt>Free storage until</dt><dd>{freeUntil}</dd></div></dl><ArrowRight className="package-open" aria-hidden="true" /></Link>;
}

export function StatusBadge({ status }: { status?: string }) {
  const value = status || "received";
  return <i className={`status-badge status-${value}`}>{formatStatus(value)}</i>;
}

export function formatStatus(status?: string) {
  const labels: Record<string, string> = {
    received: "Arrived in India",
    inspection: "Being checked",
    stored: "Ready to choose",
    action_required: "Action needed",
    requested: "Request sent",
    reviewing: "Being reviewed",
    packing: "Being packed",
    packed: "Packed",
    awaiting_payment: "Price ready",
    pending: "Ready to review",
    paid: "Paid",
    payment_pending: "Payment pending",
    ready_to_ship: "Ready to leave India",
    shipped: "Left India",
    in_transit: "On the way",
    customs: "With customs",
    out_for_delivery: "Out for delivery",
    delivered: "Delivered",
    completed: "Completed",
    rejected: "Could not process",
    cancelled: "Cancelled",
  };
  return labels[status || "received"] || (status || "received").replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function formatDate(value: unknown) {
  if (value && typeof value === "object" && "toDate" in value && typeof (value as { toDate: () => Date }).toDate === "function") {
    return new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "short", year: "numeric" }).format((value as { toDate: () => Date }).toDate());
  }
  return "Pending update";
}

function PackageSkeleton() {
  return <section className="package-list" aria-label="Loading packages">{[1, 2, 3].map((item) => <div className="package-card package-skeleton" key={item}><span /><div><i /><i /><i /></div></div>)}</section>;
}
