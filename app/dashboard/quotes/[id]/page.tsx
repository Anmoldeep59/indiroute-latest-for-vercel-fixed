"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { doc, onSnapshot } from "firebase/firestore";
import { ArrowLeft, Check, LockKeyhole, Ruler, ShieldCheck } from "lucide-react";
import { db } from "../../../../lib/firebase";
import { friendlyFirebaseError } from "../../../../lib/firebase-errors";
import { startCheckout } from "../../../../lib/start-checkout";
import { calculateShippingEstimate, formatInr, normalizeDestination, type ShippingSpeed } from "../../../../lib/shipping-estimate";
import { useDashboard } from "../../_components/DashboardProvider";
import { formatStatus, StatusBadge } from "../../packages/page";

type QuoteRecord = {
  id: string;
  userId?: string;
  status?: string;
  serviceCode?: string;
  serviceName?: string;
  destinationCountry?: string;
  actualWeightKg?: number;
  packedDimensions?: { length?: number; width?: number; height?: number };
  referenceLabel?: string;
  total?: number;
};

export default function PackedPricePage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useDashboard();
  const [quote, setQuote] = useState<QuoteRecord | null>(null);
  const [missing, setMissing] = useState(false);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    return onSnapshot(doc(db, "shippingQuotes", id), (snapshot) => {
      if (!snapshot.exists()) {
        setMissing(true);
        setQuote(null);
        return;
      }
      const record = { id: snapshot.id, ...snapshot.data() } as QuoteRecord;
      if (record.userId && record.userId !== user.uid) {
        setMissing(true);
        setQuote(null);
        return;
      }
      setQuote(record);
      setMissing(false);
    }, (err) => setError(friendlyFirebaseError(err)));
  }, [id, user.uid]);

  const destination = normalizeDestination(quote?.destinationCountry);
  const speed = (quote?.serviceCode === "standard" ? "standard" : "economy") as ShippingSpeed;
  const weight = quote?.actualWeightKg || 0;
  const dimensions = {
    length: quote?.packedDimensions?.length || 0,
    width: quote?.packedDimensions?.width || 0,
    height: quote?.packedDimensions?.height || 0,
  };
  const price = useMemo(() => {
    if (!destination || weight <= 0 || !dimensions.length || !dimensions.width || !dimensions.height) return null;
    return calculateShippingEstimate(destination, weight, speed, dimensions);
  }, [destination, weight, speed, dimensions.length, dimensions.width, dimensions.height]);

  async function payNow() {
    if (!quote) return;
    setPaying(true);
    setError("");
    try {
      await startCheckout("shipping_quote", quote.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : friendlyFirebaseError(err));
      setPaying(false);
    }
  }

  if (missing) {
    return (
      <div className="dash-content dashboard-page">
        <Link className="page-back" href="/dashboard/quotes"><ArrowLeft aria-hidden="true" /> Back to calculator</Link>
        <section className="quote-empty"><h2>No packed bill yet</h2><p>This page appears after we pack and measure your box. You cannot pay from the estimate calculator.</p></section>
      </div>
    );
  }

  if (!quote) {
    return <div className="dash-content dashboard-page"><div className="quote-loading"><span className="loader" /> Opening packed price…</div></div>;
  }

  const canPay = ["pending", "accepted", "payment_pending"].includes(quote.status || "pending") && Boolean(price?.available);

  return (
    <div className="dash-content dashboard-page">
      <Link className="page-back" href="/dashboard/quotes"><ArrowLeft aria-hidden="true" /> Estimates stay on the calculator</Link>
      <div className="page-heading">
        <div>
          <span>WAREHOUSE MEASUREMENTS · LOCKED</span>
          <h1>Pay for this packed box</h1>
          <p>Weight and size come from our India warehouse. The site calculates the INR total from those figures. You cannot change them.</p>
        </div>
        <StatusBadge status={quote.status || "pending"} />
      </div>
      {error && <div className="dashboard-notice error" role="alert">{error}</div>}

      <section className="packed-pay-layout">
        <article className="packed-pay-card">
          <div className="panel-title"><div><span>LOCKED BY INDIROUTE</span><h2>{quote.referenceLabel || "Packed shipment"}</h2></div><LockKeyhole aria-hidden="true" /></div>
          <div className="locked-measure-grid">
            <label>Destination<input readOnly disabled value={destination || quote.destinationCountry || "Not set"} /></label>
            <label>Service<input readOnly disabled value={quote.serviceName || speed} /></label>
            <label>Actual weight (kg)<input readOnly disabled value={weight ? weight.toFixed(2) : "—"} /></label>
            <label>Length (cm)<input readOnly disabled value={dimensions.length || "—"} /></label>
            <label>Width (cm)<input readOnly disabled value={dimensions.width || "—"} /></label>
            <label>Height (cm)<input readOnly disabled value={dimensions.height || "—"} /></label>
          </div>
          <p className="locked-measure-note"><Ruler aria-hidden="true" /> These four measurements were entered by warehouse staff after packing. They are not editable.</p>
        </article>

        <aside className="packed-pay-total">
          {price?.available ? (
            <>
              <small>CALCULATED FROM PACKED BOX</small>
              <strong>{formatInr(price.total)}</strong>
              <span>{price.chargeableWeightKg} kg chargeable · {price.service.name}</span>
              <ul>
                <li>Volumetric {price.volumetricWeightKg.toFixed(2)} kg</li>
                <li>Shipping + 13% {formatInr(price.shippingCost)}</li>
                <li>Handling {formatInr(price.handlingFee)}</li>
                <li>GST 18% {formatInr(price.gstAmount)}</li>
              </ul>
              {canPay ? (
                <button className="button primary" disabled={paying} onClick={payNow}>
                  {paying ? "Opening Stripe…" : <><Check aria-hidden="true" /> Pay now</>}
                </button>
              ) : (
                <p>{quote.status === "paid" ? "This shipment is already paid." : formatStatus(quote.status)}</p>
              )}
            </>
          ) : (
            <p>We still need packed weight and all three dimensions from the warehouse before this page can calculate a bill.</p>
          )}
          <small className="packed-pay-secure"><ShieldCheck aria-hidden="true" /> Stripe charges the warehouse bill, not the homepage estimate.</small>
        </aside>
      </section>
    </div>
  );
}
