import { buildNotification, isCustomerNotifyType, isStaffNotifyType, type NotifyData, type NotifyType } from "../../../lib/email-templates";
import { isValidEmail } from "../../../lib/otp";
import { sendResendEmail } from "../../../lib/resend";

export const dynamic = "force-dynamic";

const FIREBASE_API_KEY = process.env.FIREBASE_WEB_API_KEY || "AIzaSyAgN0i4Jn0-vxhCD585dWwpoyYIANYwsZc";
const FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || "indiroutefromchatgpt";
const staffRoles = ["super_admin", "ops_manager", "warehouse_staff", "packing_staff", "support", "finance"];

function json(body: unknown, status = 200) {
  return Response.json(body, { status });
}

async function lookupAuth(idToken: string) {
  const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${FIREBASE_API_KEY}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken }),
  });
  if (!response.ok) return null;
  const body = await response.json() as { users?: Array<{ localId?: string; email?: string }> };
  const user = body.users?.[0];
  if (!user?.localId || !user.email) return null;
  return { uid: user.localId, email: user.email.trim().toLowerCase() };
}

async function lookupRole(idToken: string, uid: string) {
  const response = await fetch(`https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents/users/${uid}`, {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (!response.ok) return "";
  const body = await response.json() as { fields?: { role?: { stringValue?: string } } };
  return body.fields?.role?.stringValue || "";
}

export async function POST(request: Request) {
  try {
    const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") || "";
    if (!token) return json({ error: "Sign in to send this email." }, 401);

    const actor = await lookupAuth(token);
    if (!actor) return json({ error: "Your session expired. Sign in again." }, 401);

    const payload = await request.json() as { type?: NotifyType; to?: string; data?: NotifyData };
    const type = payload.type;
    if (!type || (!isCustomerNotifyType(type) && !isStaffNotifyType(type))) {
      return json({ error: "Unknown notification type." }, 400);
    }

    const data = payload.data || {};
    let to = actor.email;

    if (isStaffNotifyType(type)) {
      const role = await lookupRole(token, actor.uid);
      if (!staffRoles.includes(role)) return json({ error: "Staff access is required for this email." }, 403);
      to = String(payload.to || "").trim().toLowerCase();
    }

    if (!isValidEmail(to)) return json({ error: "No customer email is available for this notification." }, 400);

    const message = buildNotification(type, data);
    await sendResendEmail(to, message.subject, message.html);
    return json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.includes("RESEND_API_KEY")) {
      return json({ error: "Email sending is not configured yet." }, 500);
    }
    return json({ error: "The email could not be sent." }, 500);
  }
}
