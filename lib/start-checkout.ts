import { auth } from "./firebase";

export async function startCheckout(type: "shipping_quote" | "assisted_purchase", id: string) {
  const user = auth.currentUser;
  if (!user) throw new Error("Please log in again before paying.");
  const token = await user.getIdToken();
  const response = await fetch("/api/stripe/checkout", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ type, id }),
  });
  const body = await response.json() as { url?: string; error?: string };
  if (!response.ok || !body.url) throw new Error(body.error || "Stripe checkout could not be opened.");
  window.location.assign(body.url);
}
