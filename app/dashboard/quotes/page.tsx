"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { ArrowRight, Calculator, CalendarDays, Clock3, FileCheck2, FileText, Plane, ShieldCheck, Truck } from "lucide-react";
import { db } from "../../../lib/firebase";
import { friendlyFirebaseError } from "../../../lib/firebase-errors";
import { calculateShippingEstimate, formatInr, shippingDestinations, type ShippingDestination, type ShippingSpeed } from "../../../lib/shipping-estimate";
import { useDashboard } from "../_components/DashboardProvider";
import { formatDate, formatStatus, StatusBadge } from "../packages/page";

type ShippingQuote = {
  id: string; carrier?: string; serviceName?: string; currency?: string; shippingCost?: number; handlingFee?: number; total?: number;
  etaMinDays?: number; etaMaxDays?: number; validUntil?: string; notes?: string; status?: string; referenceLabel?: string; createdAt?: unknown;
  actualWeightKg?: number; volumetricWeightKg?: number; chargeableWeightKg?: number; packedDimensions?: { length?: number; width?: number; height?: number };
  markupAmount?: number; gstAmount?: number;
};

function money(value = 0, currency = "INR") {
  if ((currency || "INR").toUpperCase() === "INR") return formatInr(value);
  return new Intl.NumberFormat("en-AU", { style: "currency", currency, maximumFractionDigits: 2 }).format(value);
}

export default function QuotesPage() {
  const { user } = useDashboard();
  const [quotes, setQuotes] = useState<ShippingQuote[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [destination, setDestination] = useState<ShippingDestination>("Australia");
  const [weight, setWeight] = useState(2);
  const [length, setLength] = useState(30);
  const [width, setWidth] = useState(25);
  const [height, setHeight] = useState(20);
  const [speed, setSpeed] = useState<ShippingSpeed>("economy");
  const estimate = calculateShippingEstimate(destination, weight, speed, { length, width, height });

  useEffect(() => {
    const quoteQuery = query(collection(db, "shippingQuotes"), where("userId", "==", user.uid));
    return onSnapshot(quoteQuery, (snapshot) => {
      setQuotes(snapshot.docs.map((item) => ({ id: item.id, ...item.data() } as ShippingQuote)));
      setLoading(false);
    }, (err) => { setError(friendlyFirebaseError(err)); setLoading(false); });
  }, [user.uid]);

  return <div className="dash-content dashboard-page">
    <div className="page-heading"><div><span>ESTIMATE ONLY · NO PAYMENT HERE</span><h1>Shipping price calculator</h1><p>Check an estimated price anytime. You cannot pay from this calculator. After we receive, pack and measure your box, you get a Pay now page with locked warehouse weight and size.</p></div></div>
    {(error) && <div className="dashboard-notice error" role="alert">{error}<button aria-label="Dismiss notification" onClick={() => setError("")}>×</button></div>}

    <section className="dashboard-calculator" aria-labelledby="calculator-title">
          <div className="dashboard-calculator-heading"><span><Calculator aria-hidden="true" /></span><div><small>ESTIMATE ONLY</small><h2 id="calculator-title">Check an estimated shipping price</h2><p>Use guessed weight and size. This is not a bill and there is no Pay button here.</p></div></div>
      <div className="dashboard-calculator-fields">
        <label>Destination<select value={destination} onChange={(event) => setDestination(event.target.value as ShippingDestination)}>{Object.keys(shippingDestinations).map((country) => <option value={country} key={country}>{country}</option>)}</select></label>
        <label>Actual weight (kg)<input type="number" min="0.5" max="30" step="0.5" value={weight} onChange={(event) => setWeight(Math.max(0.5, Number(event.target.value) || 0.5))} /></label>
        <label>Length (cm)<input type="number" min="1" value={length} onChange={(event) => setLength(Math.max(1, Number(event.target.value) || 1))} /></label><label>Width (cm)<input type="number" min="1" value={width} onChange={(event) => setWidth(Math.max(1, Number(event.target.value) || 1))} /></label><label>Height (cm)<input type="number" min="1" value={height} onChange={(event) => setHeight(Math.max(1, Number(event.target.value) || 1))} /></label>
        <fieldset><legend>Delivery service</legend><div><button type="button" className={speed === "economy" ? "active" : ""} aria-pressed={speed === "economy"} onClick={() => setSpeed("economy")}><Truck aria-hidden="true" /> Raahi · Economy</button><button type="button" className={speed === "standard" ? "active" : ""} aria-pressed={speed === "standard"} onClick={() => setSpeed("standard")}><Plane aria-hidden="true" /> Udaan · Standard</button><button type="button" disabled><Plane aria-hidden="true" /> Tez · Soon</button></div></fieldset>
        <div className="dashboard-estimate" aria-live="polite">{estimate.available ? <><small>ESTIMATE ONLY · NOT A BILL</small><strong>{formatInr(estimate.total)}</strong><span>{estimate.service.name} · {estimate.service.eta}</span><span>{estimate.chargeableWeightKg} kg chargeable · GST included</span></> : <><small>MANUAL QUOTE</small><strong>Over 30 kg</strong><span>Contact support</span></>}</div>
      </div>
      <footer><ShieldCheck aria-hidden="true" /><span>This calculator cannot take payment. The Pay now page uses only the packed weight and dimensions from our warehouse.</span><Link href="/dashboard/consolidations">Choose parcels to ship <ArrowRight aria-hidden="true" /></Link></footer>
    </section>

    <div className="final-price-heading"><div><span>AFTER WE PACK</span><h2>Pay now bills</h2></div><p>These appear only after warehouse staff enter packed weight and dimensions. Open Pay now to see the locked calculation.</p></div>
    {loading ? <div className="quote-loading"><span className="loader" /> Loading final prices…</div> : quotes.length ? <section className="quote-grid">{quotes.map((quote) => <article className={`quote-card ${quote.status === "pending" ? "featured" : ""}`} key={quote.id}>
      <header><span><Plane aria-hidden="true" /></span><div><small>{quote.carrier || "IndiRoute shipping"}</small><h2>{quote.serviceName || "International delivery"}</h2><p>{quote.referenceLabel || "Warehouse shipment"}</p></div><StatusBadge status={quote.status || "pending"} /></header>
      <div className="quote-total"><small>FINAL AMOUNT</small><strong>{money(quote.total, quote.currency)}</strong><span>{quote.currency || "INR"}</span></div>
      <dl><div><dt><Clock3 aria-hidden="true" /> Estimated delivery</dt><dd>{quote.etaMinDays || "—"}–{quote.etaMaxDays || "—"} business days</dd></div><div><dt><CalendarDays aria-hidden="true" /> Valid until</dt><dd>{quote.validUntil || "No expiry set"}</dd></div><div><dt>Shipping + 13% markup</dt><dd>{money(quote.shippingCost, quote.currency)}</dd></div><div><dt>Handling</dt><dd>{money(quote.handlingFee, quote.currency)}</dd></div>{quote.gstAmount != null ? <div><dt>GST (18%)</dt><dd>{money(quote.gstAmount, quote.currency)}</dd></div> : null}{quote.chargeableWeightKg ? <div><dt>Chargeable weight</dt><dd>{quote.chargeableWeightKg} kg</dd></div> : null}{quote.packedDimensions ? <div><dt>Packed size</dt><dd>{quote.packedDimensions.length} × {quote.packedDimensions.width} × {quote.packedDimensions.height} cm</dd></div> : null}</dl>
      {quote.notes && <p className="quote-note">{quote.notes}</p>}
      <footer>{["pending", "accepted", "payment_pending"].includes(quote.status || "pending") ? <Link className="button primary" href={`/dashboard/quotes/${quote.id}`}>Pay now <ArrowRight aria-hidden="true" /></Link> : quote.status === "paid" ? <div className="quote-accepted"><FileCheck2 aria-hidden="true" /><span><strong>Paid</strong><small>Stripe confirmed this shipping payment.</small></span></div> : <div className="quote-state"><FileText aria-hidden="true" /> {formatStatus(quote.status)}</div>}<small>Prepared {formatDate(quote.createdAt)}</small></footer>
    </article>)}</section> : <section className="quote-empty"><ShieldCheck aria-hidden="true" /><h2>No final price yet</h2><p>You can use the calculator above now. For an exact amount, combine your parcels and wait until our team packs and measures the box.</p><Link className="button primary" href="/dashboard/consolidations">Combine parcels</Link></section>}
  </div>;
}
