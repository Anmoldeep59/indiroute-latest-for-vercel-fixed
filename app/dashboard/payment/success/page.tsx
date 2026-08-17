"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { auth, db } from "../../../../lib/firebase";
import { sendNotification } from "../../../../lib/notify-client";
import { formatInr } from "../../../../lib/shipping-estimate";
import { useDashboard } from "../../_components/DashboardProvider";

function PaymentSuccessContent() {
  const { profile } = useDashboard();
  const searchParams = useSearchParams();
  const sessionId = searchParams.get("session_id") || "";
  const [state, setState] = useState<"loading" | "paid" | "error">("loading");
  const [message, setMessage] = useState("Confirming your Stripe payment…");
  const [kind, setKind] = useState("shipping_quote");

  useEffect(() => {
    let cancelled = false;
    async function confirm() {
      try {
        const user = auth.currentUser;
        if (!user || !sessionId) throw new Error("Missing payment session. Open your dashboard and try again.");
        const token = await user.getIdToken();
        const response = await fetch("/api/stripe/confirm", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId }),
        });
        const body = await response.json() as {
          error?: string;
          type?: string;
          recordId?: string;
          amountTotal?: number;
          currency?: string;
          paymentIntentId?: string;
        };
        if (!response.ok) throw new Error(body.error || "Payment could not be confirmed.");
        if (!body.recordId || !body.type) throw new Error("Stripe did not return the bill details.");

        const collectionName = body.type === "assisted_purchase" ? "assistedPurchases" : "shippingQuotes";
        try {
          await updateDoc(doc(db, collectionName, body.recordId), {
            status: "paid",
            paidAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            stripeSessionId: sessionId,
            stripePaymentIntentId: body.paymentIntentId || "",
          });
        } catch {
          // Already marked paid, or rules rejected a duplicate write.
        }

        const totalLabel = body.currency === "inr" && body.amountTotal != null
          ? formatInr(body.amountTotal / 100)
          : body.amountTotal != null
            ? `${(body.amountTotal / 100).toFixed(2)} ${body.currency?.toUpperCase()}`
            : "";
        await sendNotification("payment_received", {
          name: profile.fullName,
          customerId: profile.customerId,
          totalLabel,
          kind: body.type === "assisted_purchase" ? "Buy for me" : "shipping",
        });
        if (cancelled) return;
        setKind(body.type);
        setMessage(`Payment received${totalLabel ? ` · ${totalLabel}` : ""}.`);
        setState("paid");
      } catch (error) {
        if (cancelled) return;
        setMessage(error instanceof Error ? error.message : "Payment confirmation failed.");
        setState("error");
      }
    }
    void confirm();
    return () => { cancelled = true; };
  }, [sessionId, profile.fullName, profile.customerId]);

  const nextHref = kind === "assisted_purchase" ? "/dashboard/assisted-purchase" : "/dashboard/quotes";

  return (
    <div className="dash-content dashboard-page">
      <section className="quote-empty">
        {state === "paid" ? <CheckCircle2 aria-hidden="true" /> : <ShieldCheck aria-hidden="true" />}
        <h2>{state === "paid" ? "Payment successful" : state === "error" ? "Payment not confirmed" : "Checking Stripe…"}</h2>
        <p>{message}</p>
        <Link className="button primary" href={nextHref}>{kind === "assisted_purchase" ? "Back to Buy for me" : "Back to quotes"}</Link>
      </section>
    </div>
  );
}

export default function PaymentSuccessPage() {
  return (
    <Suspense fallback={<div className="dash-content dashboard-page"><section className="quote-empty"><p>Checking Stripe…</p></section></div>}>
      <PaymentSuccessContent />
    </Suspense>
  );
}
