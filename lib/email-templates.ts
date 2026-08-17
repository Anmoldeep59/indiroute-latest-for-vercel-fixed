import { formatLockerAddress, warehouseAddress } from "./warehouse";

export function escapeHtml(value: unknown) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function layout(title: string, body: string) {
  return `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:28px 24px;color:#0b1f3f;background:#ffffff">
      <p style="font-size:11px;letter-spacing:.16em;color:#e07a2f;font-weight:700;margin:0 0 18px">INDIROUTE</p>
      <h1 style="font-size:26px;line-height:1.25;margin:0 0 16px">${escapeHtml(title)}</h1>
      ${body}
      <p style="color:#8090a8;font-size:13px;line-height:1.6;margin:28px 0 0">Need help? ${escapeHtml(warehouseAddress.supportEmail)} · India ${escapeHtml(warehouseAddress.phone)}</p>
    </div>
  `;
}

function lockerBlock(customerId?: string) {
  const lines = formatLockerAddress(customerId);
  return `
    <div style="border:1px solid #e3e7ef;border-radius:12px;padding:16px 18px;margin:18px 0;background:#f7f8fb">
      <p style="font-size:11px;letter-spacing:.12em;color:#e07a2f;font-weight:700;margin:0 0 8px">YOUR INDIA ADDRESS</p>
      <p style="font-size:20px;font-weight:800;margin:0 0 10px">${escapeHtml(lines[0])}</p>
      <p style="margin:0;color:#53617a;line-height:1.7">${lines.slice(1).map(escapeHtml).join("<br />")}</p>
    </div>
  `;
}

export type NotifyType =
  | "welcome"
  | "locker"
  | "package_received"
  | "package_status"
  | "consolidation_requested"
  | "quote_ready"
  | "quote_accepted"
  | "assisted_requested"
  | "assisted_estimate"
  | "payment_received";

export type NotifyData = Record<string, string | number | undefined>;

const customerTypes: NotifyType[] = ["welcome", "locker", "consolidation_requested", "quote_accepted", "assisted_requested", "payment_received"];
const staffTypes: NotifyType[] = ["package_received", "package_status", "quote_ready", "assisted_estimate"];

export function isCustomerNotifyType(type: NotifyType) {
  return customerTypes.includes(type);
}

export function isStaffNotifyType(type: NotifyType) {
  return staffTypes.includes(type);
}

export function buildNotification(type: NotifyType, data: NotifyData) {
  const name = escapeHtml(data.name || "there");
  const locker = String(data.customerId || "");

  if (type === "welcome") {
    return {
      subject: `Welcome to IndiRoute · ${locker || "your India address"}`,
      html: layout("Welcome to IndiRoute", `
        <p style="color:#53617a;line-height:1.7">Hi ${name}, your account is ready. Use this India address on Amazon, Flipkart, Myntra and any other Indian store.</p>
        ${lockerBlock(locker)}
        <p style="color:#53617a;line-height:1.7">Put <strong>${escapeHtml(locker || "your locker ID")}</strong> in the recipient name field. We keep parcels free for 20 days after they arrive.</p>
      `),
    };
  }

  if (type === "locker") {
    return {
      subject: `Your IndiRoute locker ID is ${locker}`,
      html: layout("Your India locker is unlocked", `
        <p style="color:#53617a;line-height:1.7">Hi ${name}, copy this address and paste it at checkout on any Indian website.</p>
        ${lockerBlock(locker)}
      `),
    };
  }

  if (type === "package_received") {
    return {
      subject: `Parcel received in India · ${data.packageCode || "IndiRoute"}`,
      html: layout("A parcel arrived at your India address", `
        <p style="color:#53617a;line-height:1.7">Hi ${name}, we received a parcel for locker <strong>${escapeHtml(locker)}</strong>.</p>
        <p style="color:#0b1f3f;line-height:1.8"><strong>${escapeHtml(data.storeName || "Indian store")}</strong><br />Code: ${escapeHtml(data.packageCode || "—")}<br />${data.weightKg ? `Weight: ${escapeHtml(data.weightKg)} kg<br />` : ""}Open My Parcels in your dashboard to see photos and choose what to ship.</p>
      `),
    };
  }

  if (type === "package_status") {
    return {
      subject: `Parcel update · ${data.packageCode || "IndiRoute"}`,
      html: layout("Your parcel status changed", `
        <p style="color:#53617a;line-height:1.7">Hi ${name}, parcel <strong>${escapeHtml(data.packageCode || "")}</strong> is now <strong>${escapeHtml(data.statusLabel || data.status || "updated")}</strong>.</p>
      `),
    };
  }

  if (type === "consolidation_requested") {
    return {
      subject: "We received your combine & ship request",
      html: layout("We will pack these parcels together", `
        <p style="color:#53617a;line-height:1.7">Hi ${name}, we received your request to combine <strong>${escapeHtml(data.parcelCount || 0)} parcels</strong> to ${escapeHtml(data.destination || "your destination")}.</p>
        <p style="color:#53617a;line-height:1.7">You are not charged yet. After packing and measuring, we will email the exact INR amount.</p>
      `),
    };
  }

  if (type === "quote_ready") {
    const payUrl = String(data.payUrl || "https://indiroute.co/dashboard/quotes");
    return {
      subject: `Shipping price ready · ${data.totalLabel || "IndiRoute"}`,
      html: layout("Your packed box is ready to pay", `
        <p style="color:#53617a;line-height:1.7">Hi ${name}, we packed and measured ${escapeHtml(data.referenceLabel || "your shipment")}. Weight and dimensions are locked by the warehouse. Open Pay now to see the INR total calculated from those measurements. You cannot change them.</p>
        <p style="font-size:28px;font-weight:800;margin:18px 0">${escapeHtml(data.totalLabel || "")}</p>
        <p style="color:#53617a;line-height:1.7">${escapeHtml(data.serviceName || "")}${data.chargeableWeightKg ? ` · ${escapeHtml(data.chargeableWeightKg)} kg chargeable` : ""}. Customs duty is not included.</p>
        <p style="margin:24px 0 0"><a href="${escapeHtml(payUrl)}" style="display:inline-block;background:#e07a2f;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 18px;border-radius:8px">Pay now</a></p>
      `),
    };
  }

  if (type === "quote_accepted") {
    return {
      subject: "We have your price confirmation",
      html: layout("Price confirmed", `
        <p style="color:#53617a;line-height:1.7">Hi ${name}, you confirmed ${escapeHtml(data.totalLabel || "your shipping price")}. Complete payment when the secure payment step is available. This shipment is not marked paid yet.</p>
      `),
    };
  }

  if (type === "assisted_requested") {
    return {
      subject: "We received your Buy for me request",
      html: layout("We will check this product", `
        <p style="color:#53617a;line-height:1.7">Hi ${name}, we received your request for <strong>${escapeHtml(data.productName || "a product")}</strong> (${escapeHtml(data.quantity || 1)} item${Number(data.quantity) === 1 ? "" : "s"}).</p>
        <p style="color:#53617a;line-height:1.7">Nothing is purchased until you see the INR estimate and approve it.</p>
      `),
    };
  }

  if (type === "payment_received") {
    return {
      subject: `Payment received · ${data.totalLabel || "IndiRoute"}`,
      html: layout("We received your payment", `
        <p style="color:#53617a;line-height:1.7">Hi ${name}, Stripe confirmed your ${escapeHtml(data.kind || "IndiRoute")} payment${data.totalLabel ? ` of <strong>${escapeHtml(data.totalLabel)}</strong>` : ""}.</p>
        <p style="color:#53617a;line-height:1.7">Locker ${escapeHtml(locker || "—")}. Our team will continue the next warehouse step.</p>
      `),
    };
  }

  return {
    subject: `Buy for me update · ${data.productName || "IndiRoute"}`,
    html: layout("Your Buy for me estimate is ready", `
      <p style="color:#53617a;line-height:1.7">Hi ${name}, our India team updated <strong>${escapeHtml(data.productName || "your request")}</strong>.</p>
      <p style="font-size:28px;font-weight:800;margin:18px 0">${escapeHtml(data.totalLabel || "Pending")}</p>
      <p style="color:#53617a;line-height:1.7">Status: ${escapeHtml(data.statusLabel || data.status || "updated")}${data.adminNote ? `<br />Note: ${escapeHtml(data.adminNote)}` : ""}</p>
    `),
  };
}
