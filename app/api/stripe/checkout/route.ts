import { firestoreNumber, firestoreString, lookupFirebaseUser, readFirestoreDocument } from "../../../../lib/firebase-server";
import { amountInSmallestUnit, appOrigin, getStripe, stripeCurrency } from "../../../../lib/stripe-server";

export const dynamic = "force-dynamic";

function json(body: unknown, status = 200) {
  return Response.json(body, { status });
}

export async function POST(request: Request) {
  try {
    const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") || "";
    const actor = token ? await lookupFirebaseUser(token) : null;
    if (!actor) return json({ error: "Please log in again before paying." }, 401);

    const payload = await request.json() as { type?: string; id?: string };
    const type = payload.type;
    const id = payload.id?.trim();
    if ((type !== "shipping_quote" && type !== "assisted_purchase") || !id) {
      return json({ error: "Choose a shipping quote or Buy for me estimate to pay." }, 400);
    }

    const collectionName = type === "shipping_quote" ? "shippingQuotes" : "assistedPurchases";
    const fields = await readFirestoreDocument(token, collectionName, id);
    if (!fields) return json({ error: "That bill was not found for this account." }, 404);
    if (firestoreString(fields, "userId") !== actor.uid) {
      return json({ error: "That bill does not belong to this account." }, 403);
    }

    const status = firestoreString(fields, "status") || "pending";
    if (status === "paid") return json({ error: "This bill is already paid." }, 409);

    const total = type === "shipping_quote" ? firestoreNumber(fields, "total") : firestoreNumber(fields, "totalInr");
    if (!Number.isFinite(total) || total < 1) {
      return json({ error: "This estimate does not have a payable amount yet." }, 400);
    }

    const currency = stripeCurrency();
    const origin = appOrigin(request);
    const cancelPath = type === "shipping_quote" ? `/dashboard/quotes/${id}` : "/dashboard/assisted-purchase";
    const label = type === "shipping_quote"
      ? firestoreString(fields, "referenceLabel") || firestoreString(fields, "serviceName") || "IndiRoute shipping"
      : firestoreString(fields, "productName") || "IndiRoute Buy for me";
    const locker = firestoreString(fields, "customerId");

    const session = await getStripe().checkout.sessions.create({
      mode: "payment",
      customer_email: actor.email,
      success_url: `${origin}/dashboard/payment/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}${cancelPath}`,
      metadata: {
        type,
        recordId: id,
        userId: actor.uid,
        customerId: locker,
      },
      client_reference_id: actor.uid,
      line_items: [{
        quantity: 1,
        price_data: {
          currency,
          unit_amount: amountInSmallestUnit(total, currency),
          product_data: {
            name: label,
            description: locker ? `IndiRoute locker ${locker}` : "IndiRoute",
          },
        },
      }],
    });

    if (!session.url) return json({ error: "Stripe did not return a checkout URL." }, 500);
    return json({ url: session.url });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.includes("STRIPE_SECRET_KEY") || message.toLowerCase().includes("invalid api key") || message.toLowerCase().includes("api key")) {
      return json({ error: "Stripe secret key is missing or invalid. Use the full sk_live_ or sk_test_ key from Stripe → Developers → API keys." }, 500);
    }
    if (message.toLowerCase().includes("currency")) {
      return json({ error: "This Stripe account may not accept INR. If checkout fails, set STRIPE_CURRENCY=aud in Vercel env after confirming with Stripe." }, 400);
    }
    return json({ error: "Stripe checkout could not be started. Try again." }, 500);
  }
}
