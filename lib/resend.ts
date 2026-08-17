export const RESEND_FROM = process.env.RESEND_FROM || "IndiRoute <noreply@indiroute.co>";
export const RESEND_REPLY_TO = process.env.RESEND_REPLY_TO || "contact@indiroute.co";

export async function sendResendEmail(to: string, subject: string, html: string) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) throw new Error("RESEND_API_KEY is not configured.");

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: RESEND_FROM,
      reply_to: RESEND_REPLY_TO,
      to: [to],
      subject,
      html,
    }),
  });

  if (!response.ok) {
    throw new Error((await response.text()) || "Resend could not send the email.");
  }
}
