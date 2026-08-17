import { createHash, createHmac, randomInt, timingSafeEqual } from "crypto";

export const OTP_COOKIE = "indiroute_otp";
const OTP_TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;

export type OtpPurpose = "login" | "signup";

type OtpPayload = {
  email: string;
  purpose: OtpPurpose;
  hash: string;
  exp: number;
  attempts: number;
};

function secret() {
  const value = process.env.OTP_SECRET || process.env.RESEND_API_KEY;
  if (!value) throw new Error("OTP_SECRET is not configured.");
  return value;
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(email));
}

export function hashOtp(email: string, purpose: OtpPurpose, otp: string) {
  return createHash("sha256").update(`${secret()}:${normalizeEmail(email)}:${purpose}:${otp}`).digest("hex");
}

function sign(value: string) {
  return createHmac("sha256", secret()).update(value).digest("hex");
}

export function encodeOtpCookie(payload: OtpPayload) {
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${body}.${sign(body)}`;
}

export function decodeOtpCookie(value?: string | null): OtpPayload | null {
  if (!value || !value.includes(".")) return null;
  const [body, signature] = value.split(".");
  if (!body || !signature) return null;
  const expected = sign(body);
  const left = Buffer.from(signature);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as OtpPayload;
    if (!payload.email || !payload.hash || !payload.exp || !payload.purpose) return null;
    return payload;
  } catch {
    return null;
  }
}

export function createOtp(email: string, purpose: OtpPurpose) {
  const otp = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const payload: OtpPayload = {
    email: normalizeEmail(email),
    purpose,
    hash: hashOtp(email, purpose, otp),
    exp: Date.now() + OTP_TTL_MS,
    attempts: 0,
  };
  return { otp, payload, maxAge: Math.floor(OTP_TTL_MS / 1000) };
}

export function verifyOtpCode(payload: OtpPayload, email: string, purpose: OtpPurpose, otp: string) {
  if (payload.email !== normalizeEmail(email) || payload.purpose !== purpose) {
    return { ok: false as const, error: "This code is for a different email. Request a new one.", payload };
  }
  if (Date.now() > payload.exp) {
    return { ok: false as const, error: "That code has expired. Request a new one.", payload };
  }
  if (payload.attempts >= MAX_ATTEMPTS) {
    return { ok: false as const, error: "Too many incorrect attempts. Request a new code.", payload };
  }
  const next = { ...payload, attempts: payload.attempts + 1 };
  const expected = Buffer.from(payload.hash);
  const received = Buffer.from(hashOtp(email, purpose, otp.trim()));
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) {
    return { ok: false as const, error: "That code is incorrect. Check the email and try again.", payload: next };
  }
  return { ok: true as const, payload };
}

export function otpCookieHeader(value: string, maxAge: number) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${OTP_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

export function clearOtpCookieHeader() {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${OTP_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}

export function readCookie(header: string | null, name: string) {
  if (!header) return null;
  const match = header.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  return match ? match.slice(name.length + 1) : null;
}
