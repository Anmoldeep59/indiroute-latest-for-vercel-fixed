import { lookupFirebaseUser } from "../../../../lib/firebase-server";
import { getStripe } from "../../../../lib/stripe-server";

export const dynamic = "force-dynamic";

function json(body: unknown, status = 200) {
  return Response.json(body, { status });
}

export async function POST(request: Request) {
  try {
    const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") || "";
    const actor = token ? await lookupFirebaseUser(token) : null;
    if (!actor) return json({ error: "Please log in again." }, 401);

    const payload = await request.json() as { sessionId?: string };
    const sessionId = payload.sessionId?.trim();
    if (!sessionId) return json({ error: "Missing Stripe session." }, 400);

    const session = await getStripe().checkout.sessions.retrieve(sessionId);
    if (session.metadata?.userId !== actor.uid) {
      return json({ error: "This payment does not belong to this account." }, 403);
    }
    if (session.payment_status !== "paid") {
      return json({ error: "Payment is not complete yet." }, 402);
    }

    return json({
      type: session.metadata?.type,
      recordId: session.metadata?.recordId,
      customerId: session.metadata?.customerId,
      amountTotal: session.amount_total,
      currency: session.currency,
      paymentIntentId: typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id,
      sessionId: session.id,
    });
  } catch {
    return json({ error: "This Stripe payment could not be confirmed." }, 500);
  }
}
