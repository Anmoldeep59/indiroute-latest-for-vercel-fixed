export type OtpPurpose = "login" | "signup";

async function readError(response: Response) {
  try {
    const body = await response.json() as { error?: string };
    return body.error || "Something went wrong. Please try again.";
  } catch {
    return "Something went wrong. Please try again.";
  }
}

export async function requestOtp(email: string, purpose: OtpPurpose) {
  const response = await fetch("/api/auth/send-otp", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, purpose }),
  });
  if (!response.ok) throw new Error(await readError(response));
}

export async function confirmOtp(email: string, otp: string, purpose: OtpPurpose) {
  const response = await fetch("/api/auth/verify-otp", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, otp, purpose }),
  });
  if (!response.ok) throw new Error(await readError(response));
}
