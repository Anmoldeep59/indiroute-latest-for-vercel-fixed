"use client";

import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { onAuthStateChanged, signOut, User } from "firebase/auth";
import { collection, doc, getDoc, onSnapshot, query, where } from "firebase/firestore";
import { CircleHelp, Combine, FileText, Home, LockKeyhole, LogOut, MapPin, Package, ShoppingBag } from "lucide-react";
import Brand from "../../../components/Brand";
import { auth, db } from "../../../lib/firebase";
import { friendlyFirebaseError } from "../../../lib/firebase-errors";

export type CustomerProfile = {
  fullName?: string;
  email?: string;
  mobile?: string;
  country?: string;
  customerId?: string;
  role?: string;
  emailOtpVerified?: boolean;
};

export type PackageRecord = {
  id: string;
  userId: string;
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
};

type DashboardContextValue = {
  user: User;
  profile: CustomerProfile;
  setProfile: (profile: CustomerProfile) => void;
  packages: PackageRecord[];
  packagesLoading: boolean;
  dataError: string;
};

const DashboardContext = createContext<DashboardContextValue | null>(null);

export function useDashboard() {
  const value = useContext(DashboardContext);
  if (!value) throw new Error("useDashboard must be used inside DashboardProvider");
  return value;
}

function timestampValue(value: unknown) {
  if (value && typeof value === "object" && "toMillis" in value && typeof (value as { toMillis: () => number }).toMillis === "function") {
    return (value as { toMillis: () => number }).toMillis();
  }
  return 0;
}

const navItems = [
  { href: "/dashboard", label: "Home", icon: Home, exact: true },
  { href: "/dashboard/packages", label: "My parcels", icon: Package },
  { href: "/dashboard/assisted-purchase", label: "Buy for me", icon: ShoppingBag },
  { href: "/dashboard/consolidations", label: "Ship parcels", icon: Combine },
  { href: "/dashboard/quotes", label: "Price calculator", icon: FileText },
  { href: "/dashboard#address", label: "My India address", icon: MapPin, exact: true },
  { href: "/dashboard#support", label: "Support", icon: CircleHelp, exact: true },
];

const mobileNavItems = navItems.filter((item) => ["Home", "My parcels", "Buy for me", "Ship parcels", "Price calculator"].includes(item.label));

export default function DashboardProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<CustomerProfile>({});
  const [packages, setPackages] = useState<PackageRecord[]>([]);
  const [authReady, setAuthReady] = useState(false);
  const [profileLoading, setProfileLoading] = useState(true);
  const [packagesLoading, setPackagesLoading] = useState(true);
  const [dataError, setDataError] = useState("");

  useEffect(() => {
    let stopPackages: () => void = () => {};
    const stopAuth = onAuthStateChanged(auth, async (current) => {
      stopPackages();
      setUser(current);
      setAuthReady(true);
      setDataError("");
      setPackages([]);
      if (!current) {
        setProfile({});
        setProfileLoading(false);
        setPackagesLoading(false);
        return;
      }

      setProfileLoading(true);
      setPackagesLoading(true);
      try {
        const snapshot = await getDoc(doc(db, "users", current.uid));
        setProfile(snapshot.exists() ? snapshot.data() as CustomerProfile : {});
      } catch (error) {
        setDataError(friendlyFirebaseError(error));
      } finally {
        setProfileLoading(false);
      }

      const packageQuery = query(collection(db, "packages"), where("userId", "==", current.uid));
      stopPackages = onSnapshot(packageQuery, (snapshot) => {
        const records = snapshot.docs.map((item) => ({ id: item.id, ...item.data() } as PackageRecord));
        records.sort((a, b) => timestampValue(b.receivedAt ?? b.createdAt) - timestampValue(a.receivedAt ?? a.createdAt));
        setPackages(records);
        setPackagesLoading(false);
      }, (error) => {
        setDataError(friendlyFirebaseError(error));
        setPackagesLoading(false);
      });
    });

    return () => {
      stopPackages();
      stopAuth();
    };
  }, []);

  const context = useMemo(() => user ? ({ user, profile, setProfile, packages, packagesLoading, dataError }) : null, [user, profile, packages, packagesLoading, dataError]);

  if (!authReady || profileLoading) {
    return <main className="dash-loading"><Brand /><span className="loader" /><p>Opening your IndiRoute…</p></main>;
  }

  if (!user || !context) {
    return <main className="locked-page"><div><Brand /><span className="lock-orbit"><LockKeyhole aria-hidden="true" /></span><h1>Your dashboard is protected</h1><p>Log in or create an account to get your India address, see arriving parcels and choose what to ship.</p><div><Link className="button primary" href="/login">Log in</Link><Link className="button ghost" href="/signup">Create account</Link></div><Link className="back-home" href="/">← Back to homepage</Link></div></main>;
  }

  const fullName = profile.fullName || user.displayName || "IndiRoute customer";
  const firstName = fullName.split(" ")[0];

  return (
    <DashboardContext.Provider value={context}>
      <main className="dashboard-shell">
        <aside className="dash-sidebar">
          <Link href="/" aria-label="IndiRoute homepage"><img className="side-logo" src="/indiroute-icon.png" alt="" /></Link>
          <nav aria-label="Customer dashboard">
            {navItems.map(({ href, label, icon: Icon, exact }) => {
              const basePath = href.split("#")[0];
              const active = exact ? pathname === basePath : pathname.startsWith(basePath);
              return <Link className={active ? "active" : ""} href={href} key={label}><span><Icon aria-hidden="true" /></span>{label}{label === "My parcels" && <i>{packages.length}</i>}</Link>;
            })}
          </nav>
          <div className="side-bottom"><div className="storage-ring">20</div><p><strong>Free storage</strong><small>20 days from arrival</small></p></div>
        </aside>
        <section className="dash-main">
          <header className="dash-header"><Link className="dash-mobile-brand" href="/"><Brand /></Link><div className="dash-title"><span>Customer dashboard</span><h1>Good day, {firstName}</h1></div><div className="user-menu"><span>{fullName.slice(0, 2).toUpperCase()}</span><div><strong>{fullName}</strong><small>{user.email}</small></div><button onClick={() => signOut(auth)}><LogOut aria-hidden="true" /> Log out</button></div></header>
          {children}
        </section>
        <nav className="dash-mobile-nav" aria-label="Mobile dashboard navigation">
          {mobileNavItems.map(({ href, label, icon: Icon, exact }) => {
            const basePath = href.split("#")[0];
            const active = exact ? pathname === basePath : pathname.startsWith(basePath);
            const mobileLabel = label === "Ship parcels" ? "Ship" : label === "Price calculator" ? "Price" : label.replace("My ", "");
            return <Link className={active ? "active" : ""} href={href} key={label}><Icon aria-hidden="true" /><span>{mobileLabel}</span>{label === "My parcels" && packages.length > 0 && <i>{packages.length}</i>}</Link>;
          })}
        </nav>
      </main>
    </DashboardContext.Provider>
  );
}
