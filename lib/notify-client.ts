import { auth } from "./firebase";
import type { NotifyData, NotifyType } from "./email-templates";

export async function sendNotification(type: NotifyType, data: NotifyData, to?: string) {
  try {
    const user = auth.currentUser;
    if (!user) return;
    const token = await user.getIdToken();
    await fetch("/api/notify", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ type, data, to }),
    });
  } catch {
    // Email must never block signup, packing or quoting.
  }
}
