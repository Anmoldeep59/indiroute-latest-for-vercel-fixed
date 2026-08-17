import { ReactNode } from "react";
import DashboardProvider from "./_components/DashboardProvider";
import "./phase3.css";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return <DashboardProvider>{children}</DashboardProvider>;
}
