export const warehouseAddress = {
  line1: "Shiv Chowk, Ratia",
  line2: "Haryana 125051, India",
  phone: "+91 93509 51947",
  supportEmail: "contact@indiroute.co",
} as const;

export function formatLockerAddress(customerId?: string) {
  const locker = customerId ? `IndiRoute — ${customerId}` : "IndiRoute — your locker ID";
  return [locker, warehouseAddress.line1, warehouseAddress.line2, `Phone: ${warehouseAddress.phone}`];
}
