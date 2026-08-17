"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Box, CalendarDays, Combine, ExternalLink, Image as ImageIcon, Package, Ruler, Scale, ShieldCheck } from "lucide-react";
import { useDashboard } from "../../_components/DashboardProvider";
import { formatDate, formatStatus, StatusBadge } from "../page";

const timeline = ["received", "inspection", "stored", "packing", "ready_to_ship", "shipped", "in_transit", "delivered"];

export default function PackageDetailsPage() {
  const params = useParams<{ id: string }>();
  const { packages, packagesLoading } = useDashboard();
  const item = packages.find((record) => record.id === params.id);

  if (packagesLoading) return <div className="dash-content dashboard-page"><div className="details-loading"><span className="loader" /><p>Loading package details…</p></div></div>;
  if (!item) return <div className="dash-content dashboard-page"><Link className="page-back" href="/dashboard/packages"><ArrowLeft aria-hidden="true" /> My packages</Link><section className="packages-empty compact"><span><Package aria-hidden="true" /></span><h2>Package not found</h2><p>This package may have been removed or does not belong to your account.</p><Link className="button primary" href="/dashboard/packages">Return to packages</Link></section></div>;

  const currentIndex = Math.max(0, timeline.indexOf(item.status || "received"));
  const dimensions = item.dimensions;
  const canConsolidate = ["received", "inspection", "stored"].includes(item.status || "received");

  return (
    <div className="dash-content dashboard-page">
      <Link className="page-back" href="/dashboard/packages"><ArrowLeft aria-hidden="true" /> My packages</Link>
      <div className="page-heading package-detail-heading"><div><span>{item.packageCode || `IR-${item.id.slice(0, 7).toUpperCase()}`}</span><h1>{item.storeName || item.description || "Parcel received in India"}</h1><p>{item.trackingNumber ? `Store delivery tracking: ${item.trackingNumber}` : "Tracking details will appear after we process this parcel."}</p></div><div><StatusBadge status={item.status} />{canConsolidate && <Link className="button primary" href="/dashboard/consolidations"><Combine aria-hidden="true" /> Choose for shipping</Link>}</div></div>

      <section className="package-metrics">
        <article><span><Scale aria-hidden="true" /></span><div><small>Chargeable weight</small><strong>{item.weightKg ? `${item.weightKg} kg` : "Pending"}</strong></div></article>
        <article><span><Box aria-hidden="true" /></span><div><small>Items received</small><strong>{item.itemCount ?? "Pending"}</strong></div></article>
        <article><span><Ruler aria-hidden="true" /></span><div><small>Dimensions</small><strong>{dimensions?.length && dimensions?.width && dimensions?.height ? `${dimensions.length} × ${dimensions.width} × ${dimensions.height} cm` : "Pending"}</strong></div></article>
        <article><span><CalendarDays aria-hidden="true" /></span><div><small>Free storage until</small><strong>{formatDate(item.storageFreeUntil)}</strong></div></article>
      </section>

      <section className="package-detail-grid">
        <article className="package-panel"><div className="panel-title"><div><span>WAREHOUSE PHOTOS</span><h2>Package inspection</h2></div><ImageIcon aria-hidden="true" /></div>{item.photoUrls?.length ? <div className="package-photos">{item.photoUrls.map((url, index) => <a href={url} target="_blank" rel="noreferrer" key={url}><img src={url} alt={`Warehouse inspection photo ${index + 1}`} /><span><ExternalLink aria-hidden="true" /> Open photo</span></a>)}</div> : <div className="photo-empty"><ImageIcon aria-hidden="true" /><strong>Photos pending</strong><p>Our warehouse team will add package photos after inspection.</p></div>}</article>
        <article className="package-panel"><div className="panel-title"><div><span>PACKAGE PROGRESS</span><h2>Status timeline</h2></div><ShieldCheck aria-hidden="true" /></div><ol className="package-timeline">{timeline.map((status, index) => <li className={index < currentIndex ? "done" : index === currentIndex ? "current" : ""} key={status}><span>{index < currentIndex ? "✓" : index + 1}</span><div><strong>{formatStatus(status)}</strong><small>{index === currentIndex ? "Current status" : index < currentIndex ? "Completed" : "Upcoming"}</small></div></li>)}</ol></article>
      </section>

      <section className="package-info-panel"><div><small>STORE / SENDER</small><strong>{item.storeName || "Not provided"}</strong></div><div><small>ORDER NUMBER</small><strong>{item.orderNumber || "Not provided"}</strong></div><div><small>TRACKING NUMBER</small><strong>{item.trackingNumber || "Not provided"}</strong></div><div><small>DESCRIPTION</small><strong>{item.description || "Warehouse package"}</strong></div></section>
    </div>
  );
}
