import { ReactNode } from "react";
import AdminProvider from "./_components/AdminProvider";
import "./admin.css";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <AdminProvider>{children}</AdminProvider>;
}
