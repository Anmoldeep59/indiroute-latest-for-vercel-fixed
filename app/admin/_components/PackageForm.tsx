"use client";

import { ChangeEvent, FormEvent, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { collection, doc, serverTimestamp, Timestamp, writeBatch } from "firebase/firestore";
import { CheckCircle2, Image as ImageIcon, LoaderCircle, PackageCheck, Trash2, UploadCloud } from "lucide-react";
import { db } from "../../../lib/firebase";
import { friendlyFirebaseError } from "../../../lib/firebase-errors";
import { sendNotification } from "../../../lib/notify-client";
import { AdminPackage, useAdmin } from "./AdminProvider";

const statuses = ["received", "inspection", "stored", "action_required", "packing", "awaiting_payment", "ready_to_ship", "shipped", "in_transit", "customs", "out_for_delivery", "delivered", "returned", "exception"];
const dateInput = (date = new Date()) => date.toISOString().slice(0, 10);
const storedDateInput = (value: unknown, fallback: Date) => value && typeof value === "object" && "toDate" in value && typeof (value as { toDate: () => Date }).toDate === "function" ? dateInput((value as { toDate: () => Date }).toDate()) : dateInput(fallback);
const MAX_PHOTOS = 4;
const MAX_PHOTO_BYTES = 120 * 1024;
const MAX_SOURCE_BYTES = 18 * 1024 * 1024;
const MAX_EDGE = 1280;

export default function PackageForm({ existing }: { existing?: AdminPackage }) {
  const router = useRouter();
  const { user, customers } = useAdmin();
  const errorRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const initialCustomer = customers.find((customer) => customer.id === existing?.userId);
  const [form, setForm] = useState(() => ({
    userId: existing?.userId || "",
    packageCode: existing?.packageCode || `IRP-${Date.now().toString().slice(-7)}`,
    storeName: existing?.storeName || "",
    orderNumber: existing?.orderNumber || "",
    trackingNumber: existing?.trackingNumber || "",
    description: existing?.description || "",
    itemCount: String(existing?.itemCount || 1),
    weightKg: existing?.weightKg ? String(existing.weightKg) : "",
    length: existing?.dimensions?.length ? String(existing.dimensions.length) : "",
    width: existing?.dimensions?.width ? String(existing.dimensions.width) : "",
    height: existing?.dimensions?.height ? String(existing.dimensions.height) : "",
    status: existing?.status || "received",
    receivedDate: storedDateInput(existing?.receivedAt, new Date()),
    freeUntilDate: storedDateInput(existing?.storageFreeUntil, new Date(Date.now() + 20 * 86400000)),
  }));
  const [photos, setPhotos] = useState<string[]>(existing?.photoUrls || []);
  const [processingPhotos, setProcessingPhotos] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const customer = useMemo(() => customers.find((item) => item.id === form.userId) || initialCustomer, [customers, form.userId, initialCustomer]);
  const update = (field: keyof typeof form, value: string) => setForm((current) => ({ ...current, [field]: value }));

  async function selectPhotos(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files || []);
    event.target.value = "";
    if (!selected.length) return;
    const remaining = MAX_PHOTOS - photos.length;
    if (remaining <= 0) {
      setError(`You can attach up to ${MAX_PHOTOS} inspection photos.`);
      return;
    }
    setError("");
    setProcessingPhotos(true);
    try {
      const next: string[] = [];
      for (const file of selected.slice(0, remaining)) {
        if (!file.type.startsWith("image/")) throw new Error(`${file.name} is not an image.`);
        if (file.size > MAX_SOURCE_BYTES) throw new Error(`${file.name} is larger than 18 MB. Choose a smaller photo.`);
        next.push(await compressInspectionPhoto(file));
      }
      setPhotos((current) => [...current, ...next]);
      if (selected.length > remaining) setError(`Only the first ${remaining} photo${remaining === 1 ? "" : "s"} were added. The limit is ${MAX_PHOTOS}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "One of the photos could not be processed. Try a JPG, PNG or WebP image.");
      window.setTimeout(() => errorRef.current?.focus(), 0);
    } finally {
      setProcessingPhotos(false);
    }
  }

  function removePhoto(index: number) {
    setPhotos((current) => current.filter((_, photoIndex) => photoIndex !== index));
    setError("");
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!form.userId || !form.packageCode.trim() || !form.storeName.trim()) {
      setError("Select a customer and enter both the package code and store/sender.");
      window.setTimeout(() => errorRef.current?.focus(), 0);
      return;
    }
    setSaving(true);
    try {
      const packageRef = existing ? doc(db, "packages", existing.id) : doc(collection(db, "packages"));
      const auditRef = doc(collection(db, "auditLogs"));
      const batch = writeBatch(db);
      const payload = {
        userId: form.userId,
        customerId: customer?.customerId || "",
        packageCode: form.packageCode.trim(),
        storeName: form.storeName.trim(),
        orderNumber: form.orderNumber.trim(),
        trackingNumber: form.trackingNumber.trim(),
        description: form.description.trim(),
        itemCount: Number(form.itemCount) || 1,
        weightKg: Number(form.weightKg) || 0,
        dimensions: { length: Number(form.length) || 0, width: Number(form.width) || 0, height: Number(form.height) || 0 },
        status: form.status,
        photoUrls: photos,
        receivedAt: Timestamp.fromDate(new Date(`${form.receivedDate}T12:00:00`)),
        storageFreeUntil: Timestamp.fromDate(new Date(`${form.freeUntilDate}T12:00:00`)),
        updatedAt: serverTimestamp(),
        ...(existing ? {} : { createdAt: serverTimestamp(), createdBy: user.uid }),
      };
      batch.set(packageRef, payload, { merge: Boolean(existing) });
      batch.set(auditRef, { actorId: user.uid, action: existing ? "package.updated" : "package.created", entityType: "package", entityId: packageRef.id, customerUserId: form.userId, createdAt: serverTimestamp() });
      await batch.commit();
      if (customer?.email) {
        if (!existing) {
          await sendNotification("package_received", {
            name: customer.fullName,
            customerId: customer.customerId,
            storeName: form.storeName.trim(),
            packageCode: form.packageCode.trim(),
            weightKg: Number(form.weightKg) || undefined,
          }, customer.email);
        } else if (existing.status !== form.status) {
          await sendNotification("package_status", {
            name: customer.fullName,
            customerId: customer.customerId,
            packageCode: form.packageCode.trim(),
            status: form.status,
            statusLabel: formatLabel(form.status),
          }, customer.email);
        }
      }
      router.push(`/admin/packages/${packageRef.id}`);
    } catch (err) {
      setError(friendlyFirebaseError(err));
      window.setTimeout(() => errorRef.current?.focus(), 0);
    } finally { setSaving(false); }
  }

  return <form className="admin-package-form" onSubmit={submit}>
    {error && <div className="admin-error-summary" role="alert" tabIndex={-1} ref={errorRef}><strong>There is a problem</strong><span>{error}</span></div>}
    <section className="admin-form-panel"><div className="admin-panel-heading"><span>1</span><div><h2>Customer & parcel</h2><p>Connect this warehouse parcel to the correct customer account.</p></div></div><div className="admin-form-grid"><label className="full">Customer account<select required value={form.userId} onChange={(event) => update("userId", event.target.value)}><option value="">Select customer…</option>{customers.map((item) => <option value={item.id} key={item.id}>{item.customerId || "No locker"} — {item.fullName || item.email}</option>)}</select><small>{customer ? `${customer.email || ""} · ${customer.mobile || "No mobile"}` : "Searchable by locker ID and customer name."}</small></label><label>Package code<input required value={form.packageCode} onChange={(event) => update("packageCode", event.target.value)} /></label><label>Store / sender<input required value={form.storeName} onChange={(event) => update("storeName", event.target.value)} placeholder="Myntra, Amazon India…" /></label><label>Order number<input value={form.orderNumber} onChange={(event) => update("orderNumber", event.target.value)} /></label><label>Tracking number<input value={form.trackingNumber} onChange={(event) => update("trackingNumber", event.target.value)} /></label><label className="full">Package description<textarea value={form.description} onChange={(event) => update("description", event.target.value)} placeholder="Kurta set, shoes, books…" /></label></div></section>
    <section className="admin-form-panel"><div className="admin-panel-heading"><span>2</span><div><h2>Inspection details</h2><p>Record the measured parcel information visible to the customer.</p></div></div><div className="admin-form-grid metrics"><label>Items<input min="1" type="number" inputMode="numeric" value={form.itemCount} onChange={(event) => update("itemCount", event.target.value)} /></label><label>Weight (kg)<input min="0" step="0.01" type="number" inputMode="decimal" value={form.weightKg} onChange={(event) => update("weightKg", event.target.value)} /></label><label>Length (cm)<input min="0" step="0.1" type="number" inputMode="decimal" value={form.length} onChange={(event) => update("length", event.target.value)} /></label><label>Width (cm)<input min="0" step="0.1" type="number" inputMode="decimal" value={form.width} onChange={(event) => update("width", event.target.value)} /></label><label>Height (cm)<input min="0" step="0.1" type="number" inputMode="decimal" value={form.height} onChange={(event) => update("height", event.target.value)} /></label><label>Current status<select value={form.status} onChange={(event) => update("status", event.target.value)}>{statuses.map((status) => <option value={status} key={status}>{formatLabel(status)}</option>)}</select></label><label>Received date<input type="date" value={form.receivedDate} onChange={(event) => update("receivedDate", event.target.value)} /></label><label>Free storage until<input type="date" value={form.freeUntilDate} onChange={(event) => update("freeUntilDate", event.target.value)} /></label></div></section>
    <section className="admin-form-panel"><div className="admin-panel-heading"><span><ImageIcon aria-hidden="true" /></span><div><h2>Inspection photos</h2><p>Choose photos directly from this phone or computer. They are compressed automatically before saving.</p></div></div>
      <div className="admin-photo-upload">
        <input ref={fileInputRef} id="inspection-photo-input" className="admin-file-input" type="file" accept="image/*" multiple onChange={selectPhotos} disabled={processingPhotos || photos.length >= MAX_PHOTOS} />
        <label htmlFor="inspection-photo-input" className={processingPhotos || photos.length >= MAX_PHOTOS ? "disabled" : ""}>
          {processingPhotos ? <LoaderCircle className="spin" aria-hidden="true" /> : <UploadCloud aria-hidden="true" />}
          <span><strong>{processingPhotos ? "Preparing photos…" : photos.length ? "Add more photos" : "Click to upload photos"}</strong><small>Use camera or photo library · JPG, PNG or WebP</small></span>
          <b>{photos.length}/{MAX_PHOTOS}</b>
        </label>
        {photos.length > 0 && <div className="admin-photo-previews">{photos.map((photo, index) => <figure key={`${photo.slice(0, 48)}-${index}`}><img src={photo} alt={`Inspection preview ${index + 1}`} /><button type="button" onClick={() => removePhoto(index)} aria-label={`Remove inspection photo ${index + 1}`}><Trash2 aria-hidden="true" /><span>Remove</span></button></figure>)}</div>}
        <p>Up to {MAX_PHOTOS} photos. Images are compressed to keep uploads fast and stay within the free database limit.</p>
      </div>
    </section>
    <div className="admin-form-submit"><div><CheckCircle2 aria-hidden="true" /><span><strong>Customer updates automatically</strong><small>Saving publishes this parcel or status change to the customer dashboard.</small></span></div><button className="button primary" disabled={saving || processingPhotos}><PackageCheck aria-hidden="true" />{processingPhotos ? "Preparing photos…" : saving ? "Saving package…" : existing ? "Save package changes" : "Receive package"}</button></div>
  </form>;
}

function formatLabel(value: string) { return value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase()); }

async function compressInspectionPhoto(file: File) {
  const image = await loadPhoto(file);
  let scale = Math.min(1, MAX_EDGE / Math.max(image.naturalWidth, image.naturalHeight));
  let quality = 0.82;
  let blob: Blob | null = null;

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("This browser could not prepare the photo.");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", quality));
    if (blob && blob.size <= MAX_PHOTO_BYTES) break;
    quality = Math.max(0.42, quality - 0.08);
    if (attempt >= 3) scale *= 0.84;
  }

  URL.revokeObjectURL(image.src);
  if (!blob || blob.size > MAX_PHOTO_BYTES) throw new Error(`${file.name} could not be compressed enough. Try a smaller or simpler photo.`);
  return blobToDataUrl(blob);
}

function loadPhoto(file: File) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => {
      URL.revokeObjectURL(image.src);
      reject(new Error(`${file.name} could not be opened. Try a JPG, PNG or WebP photo.`));
    };
    image.src = URL.createObjectURL(file);
  });
}

function blobToDataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("The compressed photo could not be read."));
    reader.readAsDataURL(blob);
  });
}
