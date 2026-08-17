"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import PackageForm from "../../_components/PackageForm";
import { useAdmin } from "../../_components/AdminProvider";

export default function EditPackagePage() {
  const params = useParams<{ id: string }>();
  const { packages, loadingData } = useAdmin();
  const item = packages.find((record) => record.id === params.id);
  if (loadingData) return <div className="admin-content admin-loading-inline"><span className="loader" /> Loading package…</div>;
  if (!item) return <div className="admin-content"><Link className="admin-back" href="/admin/packages"><ArrowLeft aria-hidden="true" /> All packages</Link><div className="admin-table-empty standalone"><strong>Package not found</strong><p>It may have been removed or is unavailable to this staff account.</p></div></div>;
  return <div className="admin-content"><Link className="admin-back" href="/admin/packages"><ArrowLeft aria-hidden="true" /> All packages</Link><div className="admin-page-title"><div><span>{item.packageCode || item.id.slice(0,8).toUpperCase()}</span><h2>Edit package</h2><p>Changes publish to the customer dashboard immediately after saving.</p></div></div><PackageForm existing={item} /></div>;
}
