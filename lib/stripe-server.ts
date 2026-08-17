import Stripe from "stripe";

let stripe: Stripe | null = null;

export function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not configured.");
  stripe ??= new Stripe(key);
  return stripe;
}

export function stripeCurrency() {
  return (process.env.STRIPE_CURRENCY || "inr").trim().toLowerCase();
}

export function amountInSmallestUnit(total: number, currency: string) {
  const zeroDecimal = new Set(["jpy", "krw", "vnd"]);
  if (zeroDecimal.has(currency)) return Math.round(total);
  return Math.round(total * 100);
}

export function appOrigin(request: Request) {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");
  if (configured) return configured;
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto") || "http";
  return host ? `${proto}://${host}` : "http://localhost:3000";
}
