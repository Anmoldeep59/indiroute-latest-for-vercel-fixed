export const shippingDestinations = {
  Australia: { code: "AU", label: "Australia" },
  "New Zealand": { code: "NZ", label: "New Zealand" },
  "United Kingdom": { code: "GB", label: "United Kingdom" },
  Canada: { code: "CA", label: "Canada" },
  "United States": { code: "US", label: "United States" },
} as const;

export type ShippingDestination = keyof typeof shippingDestinations;
export type ShippingSpeed = "economy" | "standard" | "express";
type PricedShippingSpeed = Exclude<ShippingSpeed, "express">;

export const shippingServices = {
  economy: { name: "IndiRoute Raahi", tier: "Economy", eta: "16–21 business days", etaMin: 16, etaMax: 21, available: true },
  standard: { name: "IndiRoute Udaan", tier: "Standard", eta: "12–15 business days", etaMin: 12, etaMax: 15, available: true },
  express: { name: "IndiRoute Tez", tier: "Express", eta: "7–9 business days", etaMin: 7, etaMax: 9, available: false },
} as const;

export const PRICING_RULES = { volumetricDivisor: 5000, markupRate: 0.13, gstRate: 0.18, handlingFee: 199, maxWeightKg: 30 } as const;

type Anchor = readonly [weightKg: number, sourcePriceInr: number];

// Raahi uses the median source price; Udaan uses the highest source price.
// CSV prices are marked GST-inclusive and are normalized before customer tax.
const sourceRates: Record<ShippingDestination, Record<PricedShippingSpeed, readonly Anchor[]>> = {
  Australia: {
    economy: [[0.5, 1033], [1, 1575], [2, 2590.1], [5, 4997.3], [10, 9388.15], [20, 17984.65], [30, 28404]],
    standard: [[0.5, 1598.9], [1, 2220], [2, 3759], [5, 6484.1], [10, 11912.1], [20, 22768.1], [30, 28404]],
  },
  "New Zealand": {
    economy: [[0.5, 1415], [1, 2023.7], [2, 3145], [5, 5762], [10, 10802], [20, 20880], [30, 35235.3]],
    standard: [[0.5, 1694], [1, 2611], [2, 4443], [5, 7280.6], [10, 13652.6], [20, 26396.6], [30, 39140.6]],
  },
  "United Kingdom": {
    economy: [[0.5, 574.5], [1, 906], [2, 1437], [5, 2631], [10, 6460.5], [20, 12047.8], [30, 14956.5]],
    standard: [[0.5, 1449], [1, 1449], [2, 1972], [3, 2499], [4, 3024], [5, 3550], [10, 6050], [20, 10900], [25, 13000], [30, 15390]],
  },
  Canada: {
    economy: [[0.5, 1083], [1, 1614], [2, 2664.7], [5, 5428], [10, 11811], [20, 22655], [30, 35278.5]],
    standard: [[0.5, 2183], [1, 2743], [2, 4283], [5, 9261], [10, 15035], [20, 26824], [30, 39641]],
  },
  "United States": {
    economy: [[0.5, 1114], [1, 1503], [2, 2374], [5, 5050.4], [10, 10233], [20, 16785.7], [30, 23211]],
    standard: [[0.5, 1710], [1, 2048], [2, 3120], [3, 4608], [4, 5644], [5, 6830], [10, 12640], [15, 18855], [20, 24600], [22, 24992], [30, 34080]],
  },
};

const round = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

function interpolate(anchors: readonly Anchor[], weightKg: number) {
  if (weightKg <= anchors[0][0]) return anchors[0][1];
  for (let index = 1; index < anchors.length; index += 1) {
    const previous = anchors[index - 1];
    const current = anchors[index];
    if (weightKg <= current[0]) return previous[1] + ((weightKg - previous[0]) / (current[0] - previous[0])) * (current[1] - previous[1]);
  }
  const previous = anchors[anchors.length - 2];
  const current = anchors[anchors.length - 1];
  return current[1] + (weightKg - current[0]) * ((current[1] - previous[1]) / (current[0] - previous[0]));
}

export function normalizeDestination(value?: string): ShippingDestination | null {
  if (!value) return null;
  const normalized = value.trim().toLowerCase();
  return (Object.keys(shippingDestinations) as ShippingDestination[]).find((name) => name.toLowerCase() === normalized || shippingDestinations[name].code.toLowerCase() === normalized) || null;
}

export function calculateShippingEstimate(destination: ShippingDestination, actualWeightKg: number, speed: ShippingSpeed, dimensions = { length: 0, width: 0, height: 0 }) {
  const safeActual = Math.max(0.5, Number.isFinite(actualWeightKg) ? actualWeightKg : 0.5);
  const volumetricWeightKg = Math.max(0, dimensions.length * dimensions.width * dimensions.height / PRICING_RULES.volumetricDivisor);
  const chargeableWeightKg = Math.ceil(Math.max(safeActual, volumetricWeightKg) * 2) / 2;
  const service = shippingServices[speed];
  if (!service.available || chargeableWeightKg > PRICING_RULES.maxWeightKg) return { available: false as const, destination, speed, service, currency: "INR", symbol: "₹", actualWeightKg: round(safeActual), volumetricWeightKg: round(volumetricWeightKg), chargeableWeightKg: round(chargeableWeightKg) };

  const pricedSpeed = speed as PricedShippingSpeed;
  const sourceGross = interpolate(sourceRates[destination][pricedSpeed], chargeableWeightKg);
  const sourceIncludesGst = !(speed === "standard" && (destination === "United Kingdom" || destination === "United States"));
  const carrierNet = sourceIncludesGst ? sourceGross / (1 + PRICING_RULES.gstRate) : sourceGross;
  const markupAmount = carrierNet * PRICING_RULES.markupRate;
  const taxableSubtotal = carrierNet + markupAmount + PRICING_RULES.handlingFee;
  const gstAmount = taxableSubtotal * PRICING_RULES.gstRate;
  return { available: true as const, destination, speed, service, currency: "INR", symbol: "₹", actualWeightKg: round(safeActual), volumetricWeightKg: round(volumetricWeightKg), chargeableWeightKg: round(chargeableWeightKg), sourceRate: round(sourceGross), carrierNet: round(carrierNet), markupRate: PRICING_RULES.markupRate, markupAmount: round(markupAmount), handlingFee: PRICING_RULES.handlingFee, gstRate: PRICING_RULES.gstRate, gstAmount: round(gstAmount), shippingCost: round(carrierNet + markupAmount), total: Math.ceil(taxableSubtotal + gstAmount) };
}

export function formatInr(value: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value);
}
