import { getStripe } from "../../../../lib/stripe-server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    return Response.json({ error: "STRIPE_WEBHOOK_SECRET is not set yet." }, { status: 501 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) return Response.json({ error: "Missing Stripe signature." }, { status: 400 });

  try {
    const rawBody = await request.text();
    const event = getStripe().webhooks.constructEvent(rawBody, signature, secret);
    if (event.type === "checkout.session.completed") {
      // Paid records are marked on the success page after Stripe confirms the session.
      // Add FIREBASE_SERVICE_ACCOUNT later if you want this webhook to write Firestore itself.
    }
    return Response.json({ received: true });
  } catch {
    return Response.json({ error: "Invalid Stripe webhook." }, { status: 400 });
  }
}
