import {
  clearOtpCookieHeader,
  decodeOtpCookie,
  encodeOtpCookie,
  isValidEmail,
  OTP_COOKIE,
  otpCookieHeader,
  readCookie,
  verifyOtpCode,
  type OtpPurpose,
} from "../../../../lib/otp";

export const dynamic = "force-dynamic";

function json(body: unknown, status = 200, cookie?: string) {
  const headers = new Headers({ "Content-Type": "application/json" });
  if (cookie) headers.set("Set-Cookie", cookie);
  return new Response(JSON.stringify(body), { status, headers });
}

export async function POST(request: Request) {
  try {
    const payload = await request.json() as { email?: string; otp?: string; purpose?: OtpPurpose };
    const email = payload.email?.trim().toLowerCase() || "";
    const otp = payload.otp?.trim() || "";
    const purpose = payload.purpose;
    if (!isValidEmail(email) || (purpose !== "login" && purpose !== "signup") || !/^\d{6}$/.test(otp)) {
      return json({ error: "Enter the 6-digit code from your email." }, 400);
    }

    const stored = decodeOtpCookie(readCookie(request.headers.get("cookie"), OTP_COOKIE));
    if (!stored) {
      return json({ error: "Request a new verification code first." }, 400);
    }

    const result = verifyOtpCode(stored, email, purpose, otp);
    if (!result.ok) {
      return json(
        { error: result.error },
        400,
        otpCookieHeader(encodeOtpCookie(result.payload), Math.max(30, Math.floor((result.payload.exp - Date.now()) / 1000))),
      );
    }

    return json({ ok: true }, 200, clearOtpCookieHeader());
  } catch {
    return json({ error: "We could not check that code. Try again." }, 500);
  }
}
