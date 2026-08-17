"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight, Boxes, Check, Globe2, Headphones, Menu,
  PackageCheck, PlayCircle, Plane, ShieldCheck, ShoppingBag, Truck, X,
} from "lucide-react";
import { calculateShippingEstimate, formatInr, shippingDestinations, shippingServices, type ShippingDestination, type ShippingSpeed } from "../lib/shipping-estimate";

const steps = [
  { number: "01", title: "GET YOUR INDIA ADDRESS", body: "Create a free account and copy your personal IndiRoute delivery address in India." },
  { number: "02", title: "SHOP IN INDIA", body: "Order from any Indian website and use your IndiRoute address at checkout." },
  { number: "03", title: "CHOOSE WHAT TO SHIP", body: "When your orders arrive, choose the parcels you want packed and sent together." },
  { number: "04", title: "PAY & RECEIVE", body: "Review the final shipping price, pay securely and receive everything at your door." },
];

export default function Home() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [destination, setDestination] = useState<ShippingDestination>("Australia");
  const [weight, setWeight] = useState(2);
  const [length, setLength] = useState(30);
  const [width, setWidth] = useState(25);
  const [height, setHeight] = useState(20);
  const [speed, setSpeed] = useState<ShippingSpeed>("economy");
  const quote = useMemo(() => calculateShippingEstimate(destination, weight, speed, { length, width, height }), [destination, weight, speed, length, width, height]);
  const closeMenu = () => setMenuOpen(false);

  return (
    <main className="simple-home" id="top">
      <a className="skip-link" href="#main-content">Skip to main content</a>

      <header className="simple-header">
        <div className="simple-container header-inner">
          <a className="simple-brand" href="#top" aria-label="IndiRoute home"><Image src="/indiroute-icon.png" width={1200} height={800} unoptimized alt="" /><span>Indi<b>Route</b><small>Bringing India closer</small></span></a>
          <button className="mobile-menu" type="button" onClick={() => setMenuOpen(!menuOpen)} aria-label={menuOpen ? "Close menu" : "Open menu"} aria-expanded={menuOpen}>{menuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}</button>
          <nav className={menuOpen ? "simple-nav open" : "simple-nav"} aria-label="Main navigation">
            <a href="#services" onClick={closeMenu}>Services</a>
            <a href="#calculator" onClick={closeMenu}>Shipping Rates</a>
            <Link href="/dashboard/assisted-purchase" onClick={closeMenu}>Personal Shopper</Link>
            <a href="#how-it-works" onClick={closeMenu}>How it works?</a>
            <div className="nav-actions"><Link className="nav-login" href="/login" onClick={closeMenu}>Login</Link><Link className="nav-signup" href="/signup" onClick={closeMenu}>Sign Up</Link></div>
          </nav>
        </div>
      </header>

      <div id="main-content">
        <section className="simple-hero">
          <div className="simple-container hero-grid">
            <div className="hero-content">
              <div className="trust-badge"><i /> Built for Indians abroad, supported from India & Australia</div>
              <h1><span>International Shopping</span><br />From India to Your<br />Doorstep Worldwide</h1>
              <p>Shop from Amazon India, Flipkart, Myntra and Indian stores. We receive, combine and deliver to your address abroad.</p>
              <div className="hero-buttons"><Link className="orange-button" href="/signup">Get My Free India Address <ArrowRight aria-hidden="true" /></Link><a className="outline-button" href="#how-it-works"><PlayCircle aria-hidden="true" /> See the 4 Steps</a></div>
              <div className="hero-stats">
                <span><strong>12–21 <em>days</em></strong><small>Delivery estimate</small></span>
                <span><strong>20 <em>days</em></strong><small>Free storage</small></span>
                <span><strong>∞</strong><small>Indian stores</small></span>
                <span><strong>2</strong><small>Support regions</small></span>
              </div>
            </div>
            <div className="hero-india-art" aria-hidden="true">
              <div className="india-halo" />
              <Image src="/indiroute-truck-hero.webp" fill priority unoptimized sizes="(max-width: 800px) 100vw, 42vw" alt="" />
            </div>
          </div>
        </section>

        <section className="simple-main" id="how-it-works">
          <div className="simple-container">
            <h2 className="section-title">How does it work?</h2>
            <div className="simple-steps">
              {steps.map((step) => <article key={step.number}><span>{step.number}</span><h3>{step.title}</h3><p>{step.body}</p></article>)}
            </div>

            <h2 className="section-title services-title" id="services">Our Services</h2>
            <div className="service-cards">
              <article className="service-card">
                <div className="service-icon"><Globe2 aria-hidden="true" /></div>
                <span>SHOP & SHIP</span>
                <h3>Your own address in India</h3>
                <p>Get a personal IndiRoute delivery address in India. Use it when ordering from any Indian website, just like a normal delivery address.</p>
                <ul><li><Check aria-hidden="true" /> Free personal India address</li><li><Check aria-hidden="true" /> 20 days free storage</li><li><Check aria-hidden="true" /> Combine several orders into one box</li></ul>
                <Link href="/signup">Get your free address <ArrowRight aria-hidden="true" /></Link>
              </article>
              <article className="service-card assisted-card">
                <div className="service-icon"><ShoppingBag aria-hidden="true" /></div>
                <span>ASSISTED PURCHASE</span>
                <h3>We shop in India for you</h3>
                <p>International card not working? Send us the product link, size and colour. Our local team completes the purchase.</p>
                <ul><li><Check aria-hidden="true" /> Indian payment handled</li><li><Check aria-hidden="true" /> Product option support</li><li><Check aria-hidden="true" /> Delivered to your India address</li></ul>
                <Link href="/dashboard/assisted-purchase">Ask us to shop <ArrowRight aria-hidden="true" /></Link>
              </article>
            </div>
          </div>
        </section>

        <section className="simple-calculator" id="calculator">
          <div className="simple-container calculator-grid">
            <div className="calculator-copy"><span>ESTIMATE ONLY · NO PAYMENT</span><h2>Check an estimated shipping price</h2><p>Guess weight and box size to see an INR estimate. You cannot pay here. Payment opens only after we receive, pack and measure your parcel.</p><ul><li>13% service markup included</li><li>₹199 handling included</li><li>18% GST included</li></ul></div>
            <div className="calculator-box">
              <div className="calculator-fields"><label><span>Deliver to</span><select value={destination} onChange={(event) => setDestination(event.target.value as ShippingDestination)}>{Object.keys(shippingDestinations).map((country) => <option key={country} value={country}>{country}</option>)}</select></label><label><span>Actual weight (kg)</span><input type="number" min="0.5" max="30" step="0.5" value={weight} onChange={(event) => setWeight(Math.max(0.5, Number(event.target.value) || 0.5))} /></label><label><span>Length (cm)</span><input type="number" min="1" max="200" value={length} onChange={(event) => setLength(Math.max(1, Number(event.target.value) || 1))} /></label><label><span>Width (cm)</span><input type="number" min="1" max="200" value={width} onChange={(event) => setWidth(Math.max(1, Number(event.target.value) || 1))} /></label><label><span>Height (cm)</span><input type="number" min="1" max="200" value={height} onChange={(event) => setHeight(Math.max(1, Number(event.target.value) || 1))} /></label></div>
              <div className="speed-buttons"><button type="button" className={speed === "economy" ? "active" : ""} onClick={() => setSpeed("economy")}><Truck aria-hidden="true" /><span><b>{shippingServices.economy.name}</b><small>Economy · {shippingServices.economy.eta}</small></span></button><button type="button" className={speed === "standard" ? "active" : ""} onClick={() => setSpeed("standard")}><Plane aria-hidden="true" /><span><b>{shippingServices.standard.name}</b><small>Standard · {shippingServices.standard.eta}</small></span></button><button type="button" disabled><Plane aria-hidden="true" /><span><b>{shippingServices.express.name}</b><small>Express · Coming soon</small></span></button></div>
              {quote.available ? <><div className="calculator-breakdown"><span>Chargeable weight <b>{quote.chargeableWeightKg} kg</b></span><span>Shipping + 13% markup <b>{formatInr(quote.shippingCost)}</b></span><span>Handling <b>{formatInr(quote.handlingFee)}</b></span><span>GST (18%) <b>{formatInr(quote.gstAmount)}</b></span></div><div className="quote-row"><span><small>ESTIMATED TOTAL · INR</small><strong>{formatInr(quote.total)}</strong><em>{quote.service.name} · {quote.service.eta}</em></span><Link className="orange-button" href="/signup">Start Shipping <ArrowRight aria-hidden="true" /></Link></div></> : <div className="quote-row"><span><small>MANUAL QUOTE NEEDED</small><strong>Over 30 kg</strong><em>Contact us for heavy parcels</em></span><Link className="orange-button" href="/signup">Ask IndiRoute <ArrowRight aria-hidden="true" /></Link></div>}
              <p className="calculator-note">This is an estimate only. You cannot pay from this calculator. Destination customs duty, insurance and remote-area fees are not included.</p>
            </div>
          </div>
        </section>

        <section className="simple-trust">
          <div className="simple-container">
            <h2 className="section-title">India stays close, wherever you live.</h2>
            <p className="trust-intro">IndiRoute is built to make overseas shopping feel clear, familiar and cared for.</p>
            <div className="trust-grid"><article><PackageCheck aria-hidden="true" /><h3>Every parcel visible</h3><p>See arrivals and package status in your customer dashboard.</p></article><article><Boxes aria-hidden="true" /><h3>Pack more, ship once</h3><p>Combine purchases from different Indian stores into one parcel.</p></article><article><ShieldCheck aria-hidden="true" /><h3>Handled with care</h3><p>Your items are checked, stored and repacked before dispatch.</p></article><article><Headphones aria-hidden="true" /><h3>Real human support</h3><p>Contact support in India or Australia whenever you need help.</p></article></div>
          </div>
        </section>

        <section className="simple-cta"><div className="simple-container"><div><span>YOUR INDIA ADDRESS IS READY</span><h2>Start shopping India today.</h2><p>Create your free account and receive your personal IndiRoute address.</p></div><Link className="orange-button" href="/signup">Sign Up Free <ArrowRight aria-hidden="true" /></Link></div></section>
      </div>

      <footer className="simple-footer">
        <div className="simple-container footer-grid"><div><a className="simple-brand footer-brand" href="#top"><Image src="/indiroute-icon.png" width={1200} height={800} unoptimized alt="" /><span>Indi<b>Route</b><small>Bringing India closer</small></span></a><p>International shopping from India to your doorstep worldwide.</p><a href="mailto:contact@indiroute.co">contact@indiroute.co</a></div><div><strong>Services</strong><a href="#services">Shop & Ship</a><Link href="/dashboard/assisted-purchase">Personal Shopper</Link><a href="#calculator">Shipping Rates</a></div><div><strong>Company</strong><a href="#how-it-works">How it works?</a><Link href="/login">Customer Login</Link><Link href="/signup">Sign Up</Link></div><div><strong>Contact</strong><span>Shiv Chowk, Ratia<br />Haryana 125051, India</span><a href="tel:+919350951947">+91 93509 51947</a><a href="tel:+61413111562">+61 413 111 562</a></div></div>
        <div className="simple-container footer-bottom"><span>Made with care in India</span><span>© 2026 IndiRoute. All rights reserved.</span></div>
      </footer>
    </main>
  );
}
