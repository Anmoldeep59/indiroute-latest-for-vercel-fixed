"use client";

import PackageForm from "../../_components/PackageForm";

export default function NewPackagePage() {
  return <div className="admin-content"><div className="admin-page-title"><div><span>WAREHOUSE INTAKE</span><h2>Receive a package</h2><p>Assign the parcel to a customer, record its inspection and publish it to their dashboard.</p></div></div><PackageForm /></div>;
}
