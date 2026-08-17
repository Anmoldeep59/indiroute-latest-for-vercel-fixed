"use client";

import Link from "next/link";

export default function DashboardError({ reset }: { reset: () => void }) {
  return <main className="locked-page"><div><h1>We couldn’t open your dashboard</h1><p>Your account is safe. Please retry, or return to the homepage and try again shortly.</p><div><button className="button primary" onClick={reset}>Try again</button><Link className="button ghost" href="/">Homepage</Link></div></div></main>;
}
