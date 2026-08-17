import { sendResendEmail } from "./resend";

export async function sendOtpEmail(email: string, otp: string, purpose: "login" | "signup") {
  const action = purpose === "signup" ? "finish creating your IndiRoute account" : "log in to IndiRoute";
  await sendResendEmail(
    email,
    `${otp} is your IndiRoute verification code`,
    `
      <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#0b1f3f">
        <p style="font-size:12px;letter-spacing:.14em;color:#e07a2f;font-weight:700">INDIROUTE</p>
        <h1 style="font-size:28px;line-height:1.2">Your verification code</h1>
        <p style="color:#53617a;line-height:1.6">Use this code to ${action}. It expires in 10 minutes.</p>
        <p style="font-size:36px;letter-spacing:.28em;font-weight:800;margin:28px 0">${otp}</p>
        <p style="color:#8090a8;font-size:13px;line-height:1.6">If you did not request this, you can ignore the email.</p>
      </div>
    `,
  );
}
