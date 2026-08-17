"use client";

import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { onAuthStateChanged, signOut, User } from "firebase/auth";
import { collection, doc, getDoc, onSnapshot, query, where } from "firebase/firestore";
import { Boxes, Combine, FileText, LayoutDashboard, LogOut, PackagePlus, ShieldCheck, ShoppingBag } from "lucide-react";
import Brand from "../../../components/Brand";
import { auth, db } from "../../../lib/firebase";
import { friendlyFirebaseError } from "../../../lib/firebase-errors";

export const staffRoles = ["super_admin", "ops_manager", "warehouse_staff", "packing_staff", "support", "finance"] as const;

export type StaffProfile = { fullName?: string; email?: string; role?: string };
export type CustomerRecord = { id: string; fullName?: string; email?: string; mobile?: string; country?: string; customerId?: string; role?: string };
export type AdminPackage = {
  id: string;
  userId: string;
  customerId?: string;
  packageCode?: string;
  storeName?: string;
  orderNumber?: string;
  trackingNumber?: string;
  description?: string;
  status?: string;
  itemCount?: number;
  weightKg?: number;
  dimensions?: { length?: number; width?: number; height?: number };
  photoUrls?: string[];
  consolidationRequestId?: string;
  consolidationStatus?: string;
  receivedAt?: unknown;
  storageFreeUntil?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
};
export type AdminConsolidation = {
  id: string;
  userId: string;
  customerId?: string;
  packageIds?: string[];
  destinationCountry?: string;
  notes?: string;
  status?: string;
  packedWeightKg?: number;
  packedDimensions?: { length?: number; width?: number; height?: number };
  volumetricDivisor?: number;
  volumetricWeightKg?: number;
  chargeableWeightKg?: number;
  ratePerKg?: number;
  serviceCode?: string;
  serviceName?: string;
  carrierNet?: number;
  markupRate?: number;
  markupAmount?: number;
  handlingFee?: number;
  gstRate?: number;
  gstAmount?: number;
  shippingCost?: number;
  total?: number;
  currency?: string;
  quoteId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
};
export type AdminAssistedPurchase = {
  id: string;
  userId: string;
  customerId?: string;
  productUrl?: string;
  productName?: string;
  quantity?: number;
  color?: string;
  size?: string;
  instructions?: string;
  status?: string;
  productCostInr?: number;
  domesticShippingInr?: number;
  serviceFeeInr?: number;
  totalInr?: number;
  adminNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
};
export type AdminShippingQuote = {
  id: string;
  userId: string;
  customerId?: string;
  referenceType?: string;
  referenceId?: string;
  referenceLabel?: string;
  carrier?: string;
  serviceName?: string;
  currency?: string;
  shippingCost?: number;
  carrierNet?: number;
  markupRate?: number;
  markupAmount?: number;
  handlingFee?: number;
  gstRate?: number;
  gstAmount?: number;
  total?: number;
  etaMinDays?: number;
  etaMaxDays?: number;
  validUntil?: string;
  notes?: string;
  status?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
};

type AdminContextValue = {
  user: User;
  staff: StaffProfile;
  customers: CustomerRecord[];
  packages: AdminPackage[];
  consolidations: AdminConsolidation[];
  assistedPurchases: AdminAssistedPurchase[];
  shippingQuotes: AdminShippingQuote[];
  loadingData: boolean;
  dataError: string;
};

const AdminContext = createContext<AdminContextValue | null>(null);

export function useAdmin() {
  const value = useContext(AdminContext);
  if (!value) throw new Error("useAdmin must be used inside AdminProvider");
  return value;
}

function timestampValue(value: unknown) {
  if (value && typeof value === "object" && "toMillis" in value && typeof (value as { toMillis: () => number }).toMillis === "function") return (value as { toMillis: () => number }).toMillis();
  return 0;
}

const nav = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/packages", label: "Packages", icon: Boxes },
  { href: "/admin/packages/new", label: "Add package", icon: PackagePlus },
  { href: "/admin/consolidations", label: "Consolidations", icon: Combine },
  { href: "/admin/assisted-purchase", label: "Assisted purchase", icon: ShoppingBag },
  { href: "/admin/quotes", label: "Shipping quotes", icon: FileText },
];

const mobileNav = nav.filter((item) => item.label !== "Add package");

export default function AdminProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [staff, setStaff] = useState<StaffProfile>({});
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [packages, setPackages] = useState<AdminPackage[]>([]);
  const [consolidations, setConsolidations] = useState<AdminConsolidation[]>([]);
  const [assistedPurchases, setAssistedPurchases] = useState<AdminAssistedPurchase[]>([]);
  const [shippingQuotes, setShippingQuotes] = useState<AdminShippingQuote[]>([]);
  const [authLoading, setAuthLoading] = useState(true);
  const [loadingData, setLoadingData] = useState(true);
  const [dataError, setDataError] = useState("");

  const isLogin = pathname === "/admin/login";

  useEffect(() => {
    if (isLogin) return;
    let stopCustomers = () => {};
    let stopPackages = () => {};
    let stopConsolidations = () => {};
    let stopAssisted = () => {};
    let stopQuotes = () => {};
    const stopAuth = onAuthStateChanged(auth, async (current) => {
      setUser(current);
      if (!current) {
        setAuthLoading(false);
        router.replace("/admin/login");
        return;
      }
      try {
        const snapshot = await getDoc(doc(db, "users", current.uid));
        const profile = snapshot.exists() ? snapshot.data() as StaffProfile : {};
        setStaff(profile);
        if (!staffRoles.includes(profile.role as typeof staffRoles[number])) {
          setAuthLoading(false);
          return;
        }

        const customersQuery = query(collection(db, "users"), where("role", "==", "customer"));
        stopCustomers = onSnapshot(customersQuery, (result) => setCustomers(result.docs.map((item) => ({ id: item.id, ...item.data() } as CustomerRecord))), (error) => setDataError(friendlyFirebaseError(error)));
        stopPackages = onSnapshot(collection(db, "packages"), (result) => {
          const records = result.docs.map((item) => ({ id: item.id, ...item.data() } as AdminPackage));
          records.sort((a, b) => timestampValue(b.receivedAt ?? b.createdAt) - timestampValue(a.receivedAt ?? a.createdAt));
          setPackages(records);
          setLoadingData(false);
        }, (error) => { setDataError(friendlyFirebaseError(error)); setLoadingData(false); });
        stopConsolidations = onSnapshot(collection(db, "consolidations"), (result) => {
          const records = result.docs.map((item) => ({ id: item.id, ...item.data() } as AdminConsolidation));
          records.sort((a, b) => timestampValue(b.createdAt) - timestampValue(a.createdAt));
          setConsolidations(records);
        }, (error) => setDataError(friendlyFirebaseError(error)));
        stopAssisted = onSnapshot(collection(db, "assistedPurchases"), (result) => {
          const records = result.docs.map((item) => ({ id: item.id, ...item.data() } as AdminAssistedPurchase));
          records.sort((a, b) => timestampValue(b.createdAt) - timestampValue(a.createdAt));
          setAssistedPurchases(records);
        }, (error) => setDataError(friendlyFirebaseError(error)));
        stopQuotes = onSnapshot(collection(db, "shippingQuotes"), (result) => {
          const records = result.docs.map((item) => ({ id: item.id, ...item.data() } as AdminShippingQuote));
          records.sort((a, b) => timestampValue(b.createdAt) - timestampValue(a.createdAt));
          setShippingQuotes(records);
        }, (error) => setDataError(friendlyFirebaseError(error)));
      } catch (error) {
        setDataError(friendlyFirebaseError(error));
      } finally {
        setAuthLoading(false);
      }
    });

    return () => { stopAuth(); stopCustomers(); stopPackages(); stopConsolidations(); stopAssisted(); stopQuotes(); };
  }, [isLogin, router]);

  const context = useMemo(() => user ? ({ user, staff, customers, packages, consolidations, assistedPurchases, shippingQuotes, loadingData, dataError }) : null, [user, staff, customers, packages, consolidations, assistedPurchases, shippingQuotes, loadingData, dataError]);

  if (isLogin) return children;
  if (authLoading) return <main className="admin-loading"><Brand /><span className="loader" /><p>Checking staff access…</p></main>;
  if (!user) return null;
  if (!staffRoles.includes(staff.role as typeof staffRoles[number])) return <main className="admin-denied"><div><ShieldCheck aria-hidden="true" /><h1>Staff access required</h1><p>This Firebase account does not have an authorised IndiRoute staff role.</p><button className="button primary" onClick={() => signOut(auth).then(() => router.replace("/admin/login"))}>Use another account</button><Link href="/">Return to website</Link></div></main>;
  if (!context) return null;

  const staffName = staff.fullName || user.displayName || "IndiRoute staff";
  return <AdminContext.Provider value={context}><main className="admin-shell"><aside className="admin-sidebar"><Link className="admin-brand" href="/admin"><Brand dark /></Link><div className="admin-mode"><ShieldCheck aria-hidden="true" /><span><strong>Operations console</strong><small>{formatRole(staff.role)}</small></span></div><nav aria-label="Admin navigation">{nav.map(({ href, label, icon: Icon, exact }) => { const active = exact ? pathname === href : pathname.startsWith(href); const badge = label === "Consolidations" ? consolidations.filter((item) => item.status === "requested").length : label === "Assisted purchase" ? assistedPurchases.filter((item) => item.status === "requested").length : 0; return <Link className={active ? "active" : ""} href={href} key={label}><Icon aria-hidden="true" />{label}{badge > 0 && <i>{badge}</i>}</Link>; })}</nav><div className="admin-profile"><span>{staffName.slice(0,2).toUpperCase()}</span><div><strong>{staffName}</strong><small>{user.email}</small></div><button aria-label="Log out" onClick={() => signOut(auth).then(() => router.replace("/admin/login"))}><LogOut aria-hidden="true" /></button></div></aside><section className="admin-main"><header className="admin-header"><div><span>INDIROUTE OPERATIONS</span><h1>{nav.find((item) => item.exact ? pathname === item.href : pathname.startsWith(item.href))?.label || "Admin"}</h1></div><Link className="button admin-add" href="/admin/packages/new"><PackagePlus aria-hidden="true" /> Receive package</Link></header>{children}</section><nav className="admin-mobile-nav" aria-label="Mobile admin navigation">{mobileNav.map(({ href, label, icon: Icon, exact }) => { const active = exact ? pathname === href : pathname.startsWith(href); const mobileLabel = label === "Assisted purchase" ? "Purchase" : label === "Shipping quotes" ? "Quotes" : label; return <Link className={active ? "active" : ""} href={href} key={label}><Icon aria-hidden="true" /><span>{mobileLabel}</span></Link>; })}</nav></main></AdminContext.Provider>;
}

export function formatRole(role?: string) {
  return (role || "staff").replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}
