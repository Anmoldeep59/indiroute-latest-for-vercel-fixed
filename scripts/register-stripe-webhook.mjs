import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import Stripe from "stripe";

const envPath = resolve(".env.local");
const envText = readFileSync(envPath, "utf8");
const env = Object.fromEntries(
  envText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#") && line.includes("="))
    .map((line) => {
      const index = line.indexOf("=");
      return [line.slice(0, index), line.slice(index + 1).replace(/^"|"$/g, "")];
    }),
);

const webhookUrl = "https://indiroute.co/api/stripe/webhook";
const stripe = new Stripe(env.STRIPE_SECRET_KEY);
const existing = await stripe.webhookEndpoints.list({ limit: 100 });
const found = existing.data.find((item) => item.url === webhookUrl);

if (found) {
  console.log(`EXISTS ${found.id} ${found.status}`);
  process.exit(0);
}

const created = await stripe.webhookEndpoints.create({
  url: webhookUrl,
  enabled_events: ["checkout.session.completed"],
  description: "IndiRoute checkout paid",
});

if (!created.secret) {
  console.log("CREATED_NO_SECRET");
  process.exit(1);
}

const nextEnv = envText.includes("STRIPE_WEBHOOK_SECRET=")
  ? envText.replace(/STRIPE_WEBHOOK_SECRET=.*/, `STRIPE_WEBHOOK_SECRET=${created.secret}`)
  : `${envText.trimEnd()}\nSTRIPE_WEBHOOK_SECRET=${created.secret}\n`;
writeFileSync(envPath, nextEnv);
console.log(`CREATED ${created.id}`);
