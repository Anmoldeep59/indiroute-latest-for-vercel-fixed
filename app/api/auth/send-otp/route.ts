import { createOtp, encodeOtpCookie, isValidEmail, otpCookieHeader, type OtpPurpose } from "../../../../lib/otp";
import { sendOtpEmail } from "../../../../lib/send-otp-email";

export const dynamic = "force-dynamic";

const cooldownMs = 45_000;
const lastSent = new Map<string, number>();

function json(body: unknown, status = 200, cookie?: string) {
  const headers = new Headers({ "Content-Type": "application/json" });
  if (cookie) headers.set("Set-Cookie", cookie);
  return new Response(JSON.stringify(body), { status, headers });
}

export async function POST(request: Request) {
  try {
    const payload = await request.json() as { email?: string; purpose?: OtpPurpose };
    const email = payload.email?.trim().toLowerCase() || "";
    const purpose = payload.purpose;
    if (!isValidEmail(email) || (purpose !== "login" && purpose !== "signup")) {
      return json({ error: "Enter a valid email address." }, 400);
    }

    const previous = lastSent.get(`${purpose}:${email}`) || 0;
    if (Date.now() - previous < cooldownMs) {
      return json({ error: "Please wait a few seconds before requesting another code." }, 429);
    }

    const { otp, payload: cookiePayload, maxAge } = createOtp(email, purpose);
    await sendOtpEmail(email, otp, purpose);
    lastSent.set(`${purpose}:${email}`, Date.now());

    return json(
      { ok: true, expiresInSeconds: maxAge },
      200,
      otpCookieHeader(encodeOtpCookie(cookiePayload), maxAge),
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.includes("RESEND_API_KEY") || message.includes("OTP_SECRET")) {
      return json({ error: "Email codes are not configured yet. Add RESEND_API_KEY on the server." }, 500);
    }
    return json({ error: "We could not send the verification code. Try again in a moment." }, 500);
  }
}
