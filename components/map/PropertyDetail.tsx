"use client";

import { useState } from "react";
import Link from "next/link";
import { useData, useAuth } from "@/components/providers";
import { useStore, fieldVisibilityFor, type BrochureFieldKey } from "@/components/store";
import { StreetView } from "@/components/map/StreetView";
import { AddPhotos } from "@/components/brochure/AddPhotos";
import { Brochure } from "@/components/brochure/Brochure";
import {
  planUpload,
  DOCUMENT_TYPES,
  DRIVE_SETUP_STEPS,
  type DrivePlan,
} from "@/lib/drive";
import { OfferToLease } from "@/components/offer/OfferToLease";
import { parseYouTubeId, isValidYouTubeId, youTubeWatchUrl } from "@/lib/video/youtube";
import type {
  Building,
  BuildingStatus,
  PropertyType,
  Unit,
  UnitStatus,
  UnitType,
} from "@/lib/types";

/**
 * Property "Open details" pop-out. Rendered inside the map sidebar overlay, so
 * it fills its parent and scrolls on its own. Everything is editable in place:
 * building facts, each unit (including the internal fields), the per unit
 * listing broker, and new units. Notes are append only: captured with an
 * author and timestamp, never edited or deleted (see store.tsx).
 */

const STATUS_LABEL: Record<UnitStatus, string> = {
  available: "Available",
  let: "Let",
  for_sale: "For sale",
  owner_occupied: "Owner occupied",
};

const BUILDING_STATUS: BuildingStatus[] = ["available", "let", "for_sale"];
const UNIT_STATUS: UnitStatus[] = ["available", "let", "for_sale", "owner_occupied"];
const UNIT_TYPES: UnitType[] = ["Industrial", "Office", "Warehouse", "Retail"];
const PROPERTY_TYPES: PropertyType[] = ["Freehold", "Sectional Title"];

const zar = new Intl.NumberFormat("en-ZA", { maximumFractionDigits: 0 });
const money = (n: number) => "R " + zar.format(n);

function unitPrice(u: Unit): string {
  if (u.salePrice) return money(u.salePrice);
  if (u.grossRentalPerSqm) return `${money(u.grossRentalPerSqm)}/m2`;
  return "-";
}

const fmtDate = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString("en-ZA", { year: "numeric", month: "short", day: "numeric" })
    : "-";

const num = (s: string): number | null => {
  const n = parseFloat(s.replace(/[, ]/g, ""));
  return Number.isFinite(n) ? n : null;
};
const str = (s: string): string | null => {
  const t = s.trim();
  return t === "" ? null : t;
};

const inputCls =
  "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink focus:border-quay-blue focus:outline-none";
const labelCls = "text-[11px] font-semibold uppercase tracking-wide text-muted";

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className={labelCls}>{label}</div>
      <div className="text-sm font-medium text-ink">{value ?? "-"}</div>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className={labelCls}>{label}</span>
      <span className="mt-1 block">{children}</span>
    </label>
  );
}

/* ---- draft shapes (strings, parsed on save) ---- */

type BuildingDraft = {
  name: string;
  address: string;
  suburb: string;
  city: string;
  province: string;
  erfNo: string;
  erfSize: string;
  gla: string;
  zoning: string;
  youtubeVideoId: string;
  propertyType: PropertyType;
  status: BuildingStatus;
};

type UnitDraft = {
  unitNo: string;
  unitType: UnitType;
  sizeSqm: string;
  status: UnitStatus;
  grossRentalPerSqm: string;
  salePrice: string;
  parkingBays: string;
  listingBrokerId: string;
  amps: string;
  yardSqm: string;
  rollerShutters: string;
  security: string;
  youtubeVideoId: string;
};

type NewUnitDraft = {
  unitNo: string;
  unitType: UnitType;
  sizeSqm: string;
  status: UnitStatus;
  grossRentalPerSqm: string;
  salePrice: string;
};

const EMPTY_NEW_UNIT: NewUnitDraft = {
  unitNo: "",
  unitType: "Warehouse",
  sizeSqm: "",
  status: "available",
  grossRentalPerSqm: "",
  salePrice: "",
};

function buildingToDraft(b: Building): BuildingDraft {
  return {
    name: b.name,
    address: b.address,
    suburb: b.suburb,
    city: b.city,
    province: b.province,
    erfNo: b.erfNo ?? "",
    erfSize: b.erfSize != null ? String(b.erfSize) : "",
    gla: b.gla != null ? String(b.gla) : "",
    zoning: b.zoning ?? "",
    youtubeVideoId: b.youtubeVideoId ?? "",
    propertyType: b.propertyType,
    status: b.status,
  };
}

function unitToDraft(u: Unit): UnitDraft {
  return {
    unitNo: u.unitNo,
    unitType: u.unitType,
    sizeSqm: String(u.sizeSqm ?? ""),
    status: u.status,
    grossRentalPerSqm: u.grossRentalPerSqm != null ? String(u.grossRentalPerSqm) : "",
    salePrice: u.salePrice != null ? String(u.salePrice) : "",
    parkingBays: u.parkingBays != null ? String(u.parkingBays) : "",
    listingBrokerId: u.listingBrokerId ?? "",
    amps: u.amps != null ? String(u.amps) : "",
    yardSqm: u.yardSqm != null ? String(u.yardSqm) : "",
    rollerShutters: u.rollerShutters ?? "",
    security: u.security ?? "",
    youtubeVideoId: u.youtubeVideoId ?? "",
  };
}

export function PropertyDetail({ building, onBack }: { building: Building; onBack: () => void }) {
  const data = useData();
  const { user } = useAuth();
  const {
    buildings,
    updateBuilding,
    updateUnit,
    addUnit,
    addNote,
    fieldVisibility,
    setFieldVisibility,
  } = useStore();

  // always render the latest building from the store
  const b = buildings.find((x) => x.id === building.id) ?? building;

  const brokers = data.users.filter((u) => u.isBroker);
  const brokerName = (id?: string | null) =>
    (id ? brokers.find((u) => u.id === id)?.name : null) ?? "Unassigned";

  const owners = b.ownerIds
    .map((id) => data.owners.find((o) => o.id === id))
    .filter((o): o is NonNullable<typeof o> => Boolean(o));

  const ownerOccupied = b.units.some((u) => u.status === "owner_occupied");
  const letUnits = b.units.filter((u) => u.status === "let" || u.tenantId);

  /* ---- local UI state ---- */
  const [showStreet, setShowStreet] = useState(false);
  const [showAddPhotos, setShowAddPhotos] = useState(false);
  const [showBrochure, setShowBrochure] = useState(false);
  const [showOffer, setShowOffer] = useState(false);

  const [editB, setEditB] = useState(false);
  const [bDraft, setBDraft] = useState<BuildingDraft>(() => buildingToDraft(b));

  const [editUnitId, setEditUnitId] = useState<string | null>(null);
  const [uDraft, setUDraft] = useState<UnitDraft | null>(null);

  const [adding, setAdding] = useState(false);
  const [newUnit, setNewUnit] = useState<NewUnitDraft>(EMPTY_NEW_UNIT);

  const [noteText, setNoteText] = useState("");

  /* ---- Documents panel (Drive planner, inert while DRIVE_WRITE_ENABLED=0) ---- */
  const [docType, setDocType] = useState<string>(DOCUMENT_TYPES[0]);
  const [docPlan, setDocPlan] = useState<DrivePlan | null>(null);
  const [showDriveSetup, setShowDriveSetup] = useState(false);

  function addDocuments() {
    // Nothing uploads while Drive is off: this returns the DRY RUN plan only.
    setDocPlan(planUpload(b, "example-document.pdf", docType));
  }

  function startEditBuilding() {
    setBDraft(buildingToDraft(b));
    setEditB(true);
  }
  function saveBuilding() {
    updateBuilding(b.id, {
      name: bDraft.name.trim() || b.name,
      address: bDraft.address,
      suburb: bDraft.suburb,
      city: bDraft.city,
      province: bDraft.province,
      erfNo: str(bDraft.erfNo),
      erfSize: num(bDraft.erfSize),
      gla: num(bDraft.gla),
      zoning: str(bDraft.zoning),
      youtubeVideoId: parseYouTubeId(bDraft.youtubeVideoId),
      propertyType: bDraft.propertyType,
      status: bDraft.status,
    });
    setEditB(false);
  }

  function startEditUnit(u: Unit) {
    setUDraft(unitToDraft(u));
    setEditUnitId(u.id);
  }
  function saveUnit(unitId: string) {
    if (!uDraft) return;
    updateUnit(b.id, unitId, {
      unitNo: uDraft.unitNo.trim() || unitId,
      unitType: uDraft.unitType,
      sizeSqm: num(uDraft.sizeSqm) ?? 0,
      status: uDraft.status,
      grossRentalPerSqm: num(uDraft.grossRentalPerSqm),
      salePrice: num(uDraft.salePrice),
      parkingBays: num(uDraft.parkingBays),
      listingBrokerId: uDraft.listingBrokerId || null,
      amps: num(uDraft.amps),
      yardSqm: num(uDraft.yardSqm),
      rollerShutters: str(uDraft.rollerShutters),
      security: str(uDraft.security),
      youtubeVideoId: parseYouTubeId(uDraft.youtubeVideoId),
    });
    setEditUnitId(null);
    setUDraft(null);
  }

  function saveNewUnit() {
    if (!newUnit.unitNo.trim() && !newUnit.sizeSqm.trim()) return;
    addUnit(b.id, {
      unitNo: newUnit.unitNo.trim() || "New unit",
      unitType: newUnit.unitType,
      sizeSqm: num(newUnit.sizeSqm) ?? 0,
      status: newUnit.status,
      grossRentalPerSqm: num(newUnit.grossRentalPerSqm),
      salePrice: num(newUnit.salePrice),
    });
    setNewUnit(EMPTY_NEW_UNIT);
    setAdding(false);
  }

  function submitNote() {
    const text = noteText.trim();
    if (!text) return;
    addNote(b.id, user?.name ?? "You", text);
    setNoteText("");
  }

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      {showStreet && <StreetView building={b} onClose={() => setShowStreet(false)} />}
      {showAddPhotos && (
        <AddPhotos buildingId={b.id} onClose={() => setShowAddPhotos(false)} />
      )}
      {showBrochure && <Brochure building={b} onClose={() => setShowBrochure(false)} />}
      {showOffer && <OfferToLease building={b} onClose={() => setShowOffer(false)} />}

      {/* Header */}
      <div className="bg-gradient-to-br from-quay-blue to-quay-navy px-5 py-5 text-white">
        <button
          onClick={onBack}
          className="mb-3 text-xs font-semibold text-quay-light-blue hover:text-white"
        >
          &larr; Back to list
        </button>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-bold uppercase tracking-tight">{b.name}</h2>
            <p className="text-sm text-white/70">{b.suburb}</p>
          </div>
          <span className={`pill pill-${b.status} flex-none`}>{STATUS_LABEL[b.status]}</span>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            onClick={() => setShowStreet(true)}
            className="btn btn-yellow !px-3 !py-1.5 !text-xs"
          >
            Street View
          </button>
          <button
            onClick={() => setShowAddPhotos(true)}
            className="btn !border-white/40 !bg-white/10 !px-3 !py-1.5 !text-xs !text-white hover:!bg-white/20"
          >
            Add photos
          </button>
          <button
            onClick={() => setShowBrochure(true)}
            className="btn !border-white/40 !bg-white/10 !px-3 !py-1.5 !text-xs !text-white hover:!bg-white/20"
          >
            Brochure
          </button>
          <button
            onClick={() => setShowOffer(true)}
            className="btn !border-white/40 !bg-white/10 !px-3 !py-1.5 !text-xs !text-white hover:!bg-white/20"
          >
            Offer to lease
          </button>
          <Link
            href={`/brand-video?name=${encodeURIComponent(b.name)}`}
            className="btn !border-white/40 !bg-white/10 !px-3 !py-1.5 !text-xs !text-white hover:!bg-white/20"
          >
            Brand a walkthrough video
          </Link>
          {!editB ? (
            <button
              onClick={startEditBuilding}
              className="btn !border-white/40 !bg-white/10 !px-3 !py-1.5 !text-xs !text-white hover:!bg-white/20"
            >
              Edit building
            </button>
          ) : (
            <>
              <button onClick={saveBuilding} className="btn btn-yellow !px-3 !py-1.5 !text-xs">
                Save
              </button>
              <button
                onClick={() => setEditB(false)}
                className="btn !border-white/40 !bg-transparent !px-3 !py-1.5 !text-xs !text-white hover:!bg-white/10"
              >
                Cancel
              </button>
            </>
          )}
        </div>
      </div>

      <div className="space-y-6 p-5">
        {/* Two columns */}
        <div className="grid gap-5 lg:grid-cols-2">
          {/* LEFT: Landlord and owner */}
          <section className="space-y-4">
            <h3 className="h-title text-sm">Landlord and owner</h3>

            <div className="card space-y-3 p-4">
              <Fact
                label="Location"
                value={[b.suburb, b.city, b.province].filter(Boolean).join(", ")}
              />
              {editB ? (
                <>
                  <Field label="Address">
                    <input
                      className={inputCls}
                      value={bDraft.address}
                      onChange={(e) => setBDraft({ ...bDraft, address: e.target.value })}
                    />
                  </Field>
                  <div className="grid grid-cols-3 gap-2">
                    <Field label="Suburb">
                      <input
                        className={inputCls}
                        value={bDraft.suburb}
                        onChange={(e) => setBDraft({ ...bDraft, suburb: e.target.value })}
                      />
                    </Field>
                    <Field label="City">
                      <input
                        className={inputCls}
                        value={bDraft.city}
                        onChange={(e) => setBDraft({ ...bDraft, city: e.target.value })}
                      />
                    </Field>
                    <Field label="Province">
                      <input
                        className={inputCls}
                        value={bDraft.province}
                        onChange={(e) => setBDraft({ ...bDraft, province: e.target.value })}
                      />
                    </Field>
                  </div>
                </>
              ) : (
                <Fact label="Address" value={b.address} />
              )}

              <Fact
                label="Owner or occupier status"
                value={ownerOccupied ? "Owner occupier" : "Investor landlord"}
              />
              <Fact label="Listing broker" value={brokerName(b.listingBrokerId)} />
            </div>

            {/* Companies / owners */}
            <div className="space-y-2">
              <div className={labelCls}>Company {owners.length > 1 ? "names" : "name"}</div>
              {owners.length === 0 && <div className="text-sm text-muted">No owner on record.</div>}
              {owners.map((o) => (
                <div key={o.id} className="card p-3">
                  <div className="text-sm font-semibold text-ink">{o.companyName}</div>
                  {o.entityName && o.entityName !== o.companyName && (
                    <div className="text-xs text-muted">{o.entityName}</div>
                  )}
                  {o.contact && <div className="mt-1 text-xs text-muted">Contact: {o.contact}</div>}
                </div>
              ))}
            </div>

            {/* Notes trail */}
            <div className="space-y-2">
              <div className={labelCls}>Notes trail</div>
              <div className="flex flex-col gap-2">
                <textarea
                  className={inputCls + " min-h-[70px] resize-y"}
                  placeholder="Add a note. Notes are kept with your name and the date, and cannot be edited."
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                />
                <div>
                  <button onClick={submitNote} className="btn btn-primary !py-1.5 !text-xs">
                    Add note
                  </button>
                </div>
              </div>
              <div className="space-y-2">
                {b.notes.length === 0 && <div className="text-sm text-muted">No notes yet.</div>}
                {b.notes.map((n) => (
                  <div key={n.id} className="card p-3">
                    <div className="flex items-center justify-between text-xs text-muted">
                      <span className="font-semibold text-ink">{n.author}</span>
                      <span>{fmtDate(n.date)}</span>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap text-sm text-ink">{n.text}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* RIGHT: Tenant details */}
          <section className="space-y-4">
            <h3 className="h-title text-sm">Tenant details</h3>
            {letUnits.length === 0 && (
              <div className="card p-4 text-sm text-muted">No tenants captured</div>
            )}
            <div className="space-y-2">
              {letUnits.map((u) => {
                const tenant = u.tenantId
                  ? data.tenants.find((t) => t.id === u.tenantId)
                  : null;
                return (
                  <div key={u.id} className="card p-3">
                    <div className="flex items-center justify-between">
                      <div className="text-sm font-semibold text-ink">
                        {tenant?.name ?? "Tenant not captured"}
                      </div>
                      <div className="text-xs text-muted">Unit {u.unitNo}</div>
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                      <Fact label="Contact" value={tenant?.contact ?? "-"} />
                      <Fact label="Cell" value={tenant?.cell ?? "-"} />
                      <Fact label="Email" value={tenant?.email ?? "-"} />
                      <Fact label="Lease expiry" value={fmtDate(u.lease?.expiry)} />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Property facts */}
        <section>
          <h3 className="h-title mb-2 text-sm">Property facts</h3>
          {editB ? (
            <div className="card grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
              <Field label="Name">
                <input
                  className={inputCls}
                  value={bDraft.name}
                  onChange={(e) => setBDraft({ ...bDraft, name: e.target.value })}
                />
              </Field>
              <Field label="Erf no">
                <input
                  className={inputCls}
                  value={bDraft.erfNo}
                  onChange={(e) => setBDraft({ ...bDraft, erfNo: e.target.value })}
                />
              </Field>
              <Field label="Erf size m2">
                <input
                  className={inputCls}
                  inputMode="numeric"
                  value={bDraft.erfSize}
                  onChange={(e) => setBDraft({ ...bDraft, erfSize: e.target.value })}
                />
              </Field>
              <Field label="GLA m2">
                <input
                  className={inputCls}
                  inputMode="numeric"
                  value={bDraft.gla}
                  onChange={(e) => setBDraft({ ...bDraft, gla: e.target.value })}
                />
              </Field>
              <Field label="Zoning">
                <input
                  className={inputCls}
                  value={bDraft.zoning}
                  onChange={(e) => setBDraft({ ...bDraft, zoning: e.target.value })}
                />
              </Field>
              <Field label="YouTube video ID">
                <input
                  className={inputCls}
                  value={bDraft.youtubeVideoId}
                  onChange={(e) => setBDraft({ ...bDraft, youtubeVideoId: e.target.value })}
                />
                <span className="mt-1 block text-[11px] text-muted">
                  Paste the 11 character ID or the full YouTube link.
                </span>
                {bDraft.youtubeVideoId.trim() !== "" &&
                  !isValidYouTubeId(bDraft.youtubeVideoId) && (
                    <span className="mt-1 block text-[11px] text-quay-red">
                      That does not look like a YouTube ID or link.
                    </span>
                  )}
              </Field>
              <Field label="Type">
                <select
                  className={inputCls}
                  value={bDraft.propertyType}
                  onChange={(e) =>
                    setBDraft({ ...bDraft, propertyType: e.target.value as PropertyType })
                  }
                >
                  {PROPERTY_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Status">
                <select
                  className={inputCls}
                  value={bDraft.status}
                  onChange={(e) =>
                    setBDraft({ ...bDraft, status: e.target.value as BuildingStatus })
                  }
                >
                  {BUILDING_STATUS.map((s) => (
                    <option key={s} value={s}>
                      {STATUS_LABEL[s]}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Fact label="Erf no" value={b.erfNo} />
              <Fact label="Erf size" value={b.erfSize ? `${zar.format(b.erfSize)} m2` : "-"} />
              <Fact label="GLA" value={b.gla ? `${zar.format(b.gla)} m2` : "-"} />
              <Fact label="Zoning" value={b.zoning} />
              <Fact label="Type" value={b.propertyType} />
              <Fact
                label="Status"
                value={<span className={`pill pill-${b.status}`}>{STATUS_LABEL[b.status]}</span>}
              />
              <Fact
                label="Walkthrough video"
                value={
                  b.youtubeVideoId ? (
                    <a
                      href={youTubeWatchUrl(b.youtubeVideoId)}
                      target="_blank"
                      rel="noreferrer"
                      className="text-quay-blue hover:underline"
                    >
                      {b.youtubeVideoId}
                    </a>
                  ) : (
                    "Not set yet"
                  )
                }
              />
            </div>
          )}
        </section>

        {/* Units */}
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="h-title text-sm">Units</h3>
            <button
              onClick={() => setAdding((v) => !v)}
              className="btn btn-ghost !py-1.5 !text-xs"
            >
              {adding ? "Close" : "Add unit"}
            </button>
          </div>

          {/* Add unit form */}
          {adding && (
            <div className="card mb-3 grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
              <Field label="Unit no">
                <input
                  className={inputCls}
                  value={newUnit.unitNo}
                  onChange={(e) => setNewUnit({ ...newUnit, unitNo: e.target.value })}
                />
              </Field>
              <Field label="Type">
                <select
                  className={inputCls}
                  value={newUnit.unitType}
                  onChange={(e) =>
                    setNewUnit({ ...newUnit, unitType: e.target.value as UnitType })
                  }
                >
                  {UNIT_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Size m2">
                <input
                  className={inputCls}
                  inputMode="numeric"
                  value={newUnit.sizeSqm}
                  onChange={(e) => setNewUnit({ ...newUnit, sizeSqm: e.target.value })}
                />
              </Field>
              <Field label="Status">
                <select
                  className={inputCls}
                  value={newUnit.status}
                  onChange={(e) =>
                    setNewUnit({ ...newUnit, status: e.target.value as UnitStatus })
                  }
                >
                  {UNIT_STATUS.map((s) => (
                    <option key={s} value={s}>
                      {STATUS_LABEL[s]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Rate /m2">
                <input
                  className={inputCls}
                  inputMode="numeric"
                  value={newUnit.grossRentalPerSqm}
                  onChange={(e) =>
                    setNewUnit({ ...newUnit, grossRentalPerSqm: e.target.value })
                  }
                />
              </Field>
              <Field label="Sale price">
                <input
                  className={inputCls}
                  inputMode="numeric"
                  value={newUnit.salePrice}
                  onChange={(e) => setNewUnit({ ...newUnit, salePrice: e.target.value })}
                />
              </Field>
              <div className="sm:col-span-3">
                <button onClick={saveNewUnit} className="btn btn-primary !py-1.5 !text-xs">
                  Add unit
                </button>
              </div>
            </div>
          )}

          <div className="space-y-2">
            {b.units.length === 0 && <div className="text-sm text-muted">No units captured.</div>}
            {b.units.map((u) => {
              const editing = editUnitId === u.id;
              const vis = fieldVisibilityFor(fieldVisibility, u.id);
              const tenant = u.tenantId ? data.tenants.find((t) => t.id === u.tenantId) : null;

              if (editing && uDraft) {
                return (
                  <div key={u.id} className="card space-y-3 p-4">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <Field label="Unit no">
                        <input
                          className={inputCls}
                          value={uDraft.unitNo}
                          onChange={(e) => setUDraft({ ...uDraft, unitNo: e.target.value })}
                        />
                      </Field>
                      <Field label="Type">
                        <select
                          className={inputCls}
                          value={uDraft.unitType}
                          onChange={(e) =>
                            setUDraft({ ...uDraft, unitType: e.target.value as UnitType })
                          }
                        >
                          {UNIT_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Size m2">
                        <input
                          className={inputCls}
                          inputMode="numeric"
                          value={uDraft.sizeSqm}
                          onChange={(e) => setUDraft({ ...uDraft, sizeSqm: e.target.value })}
                        />
                      </Field>
                      <Field label="Status">
                        <select
                          className={inputCls}
                          value={uDraft.status}
                          onChange={(e) =>
                            setUDraft({ ...uDraft, status: e.target.value as UnitStatus })
                          }
                        >
                          {UNIT_STATUS.map((s) => (
                            <option key={s} value={s}>
                              {STATUS_LABEL[s]}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Gross rental /m2">
                        <input
                          className={inputCls}
                          inputMode="numeric"
                          value={uDraft.grossRentalPerSqm}
                          onChange={(e) =>
                            setUDraft({ ...uDraft, grossRentalPerSqm: e.target.value })
                          }
                        />
                      </Field>
                      <Field label="Sale price">
                        <input
                          className={inputCls}
                          inputMode="numeric"
                          value={uDraft.salePrice}
                          onChange={(e) => setUDraft({ ...uDraft, salePrice: e.target.value })}
                        />
                      </Field>
                      <Field label="Parking bays">
                        <input
                          className={inputCls}
                          inputMode="numeric"
                          value={uDraft.parkingBays}
                          onChange={(e) => setUDraft({ ...uDraft, parkingBays: e.target.value })}
                        />
                      </Field>
                      <Field label="Listing broker (ask them, not the landlord)">
                        <select
                          className={inputCls}
                          value={uDraft.listingBrokerId}
                          onChange={(e) =>
                            setUDraft({ ...uDraft, listingBrokerId: e.target.value })
                          }
                        >
                          <option value="">Unassigned</option>
                          {brokers.map((br) => (
                            <option key={br.id} value={br.id}>
                              {br.name}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="YouTube video ID">
                        <input
                          className={inputCls}
                          value={uDraft.youtubeVideoId}
                          onChange={(e) =>
                            setUDraft({ ...uDraft, youtubeVideoId: e.target.value })
                          }
                        />
                        <span className="mt-1 block text-[11px] text-muted">
                          Paste the 11 character ID or the full YouTube link.
                        </span>
                        {uDraft.youtubeVideoId.trim() !== "" &&
                          !isValidYouTubeId(uDraft.youtubeVideoId) && (
                            <span className="mt-1 block text-[11px] text-quay-red">
                              That does not look like a YouTube ID or link.
                            </span>
                          )}
                      </Field>
                    </div>

                    {/* Internal fields */}
                    <div className="rounded-lg border border-line bg-surface-2 p-3">
                      <p className="mb-2 text-[11px] text-muted">
                        Internal fields. Amps, yard size, roller shutters and security are off the
                        brochure by default.
                      </p>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <InternalField
                          label="Amps"
                          value={uDraft.amps}
                          onChange={(v) => setUDraft({ ...uDraft, amps: v })}
                          show={vis.amps}
                          onToggle={(c) => setFieldVisibility(u.id, "amps", c)}
                          inputMode="numeric"
                        />
                        <InternalField
                          label="Yard size m2"
                          value={uDraft.yardSqm}
                          onChange={(v) => setUDraft({ ...uDraft, yardSqm: v })}
                          show={vis.yardSqm}
                          onToggle={(c) => setFieldVisibility(u.id, "yardSqm", c)}
                          inputMode="numeric"
                        />
                        <InternalField
                          label="Roller shutters"
                          value={uDraft.rollerShutters}
                          onChange={(v) => setUDraft({ ...uDraft, rollerShutters: v })}
                          show={vis.rollerShutters}
                          onToggle={(c) => setFieldVisibility(u.id, "rollerShutters", c)}
                        />
                        <InternalField
                          label="Security"
                          value={uDraft.security}
                          onChange={(v) => setUDraft({ ...uDraft, security: v })}
                          show={vis.security}
                          onToggle={(c) => setFieldVisibility(u.id, "security", c)}
                        />
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <button
                        onClick={() => saveUnit(u.id)}
                        className="btn btn-primary !py-1.5 !text-xs"
                      >
                        Save
                      </button>
                      <button
                        onClick={() => {
                          setEditUnitId(null);
                          setUDraft(null);
                        }}
                        className="btn btn-ghost !py-1.5 !text-xs"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                );
              }

              // read mode
              return (
                <div key={u.id} className="card p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-ink">Unit {u.unitNo}</span>
                        <span className={`pill pill-${u.status} !px-2 !py-0.5 !text-[10px]`}>
                          {STATUS_LABEL[u.status]}
                        </span>
                      </div>
                      <div className="mt-1 text-xs text-muted">
                        {u.unitType} &middot; {zar.format(u.sizeSqm)} m2 &middot; {unitPrice(u)}
                      </div>
                    </div>
                    <div className="flex flex-none items-center gap-2">
                      <Link
                        href={`/brand-video?name=${encodeURIComponent(b.name + " Unit " + u.unitNo)}`}
                        className="btn btn-ghost flex-none !py-1 !text-xs"
                      >
                        Brand video
                      </Link>
                      <button
                        onClick={() => startEditUnit(u)}
                        className="btn btn-ghost flex-none !py-1 !text-xs"
                      >
                        Edit
                      </button>
                    </div>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                    <Fact label="Parking" value={u.parkingBays != null ? u.parkingBays : "-"} />
                    <Fact label="Tenant" value={tenant?.name ?? "-"} />
                    <Fact label="Lease expiry" value={fmtDate(u.lease?.expiry)} />
                    <Fact label="Listing broker" value={brokerName(u.listingBrokerId)} />
                  </div>
                  {u.youtubeVideoId && (
                    <div className="mt-2 text-xs text-muted">
                      Video:{" "}
                      <a
                        href={youTubeWatchUrl(u.youtubeVideoId)}
                        target="_blank"
                        rel="noreferrer"
                        className="text-quay-blue hover:underline"
                      >
                        {u.youtubeVideoId}
                      </a>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Documents (Drive planner, inert while DRIVE_WRITE_ENABLED=0) */}
        <section>
          <h3 className="h-title mb-2 text-sm">Documents</h3>
          <div className="card space-y-3 p-4">
            <div className="flex flex-wrap items-end gap-3">
              <Field label="Document type">
                <select
                  className={inputCls}
                  value={docType}
                  onChange={(e) => setDocType(e.target.value)}
                >
                  {DOCUMENT_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </Field>
              <button onClick={addDocuments} className="btn btn-primary !py-1.5 !text-xs">
                Add documents
              </button>
            </div>

            <p className="text-[11px] text-muted">
              Nothing is uploaded while Drive is off. This shows what would be created.
            </p>

            {docPlan && (
              <div className="rounded-lg border border-line bg-surface-2 p-3 text-sm text-ink">
                {docPlan.action}
              </div>
            )}

            <div>
              <button
                onClick={() => setShowDriveSetup((v) => !v)}
                className="text-xs font-semibold text-quay-blue hover:underline"
              >
                {showDriveSetup ? "Hide Drive setup" : "Drive setup"}
              </button>
              {showDriveSetup && (
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs text-muted">
                  {DRIVE_SETUP_STEPS.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

/** One internal field: value input plus a "show on brochure" checkbox. */
function InternalField({
  label,
  value,
  onChange,
  show,
  onToggle,
  inputMode,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  show: boolean;
  onToggle: (checked: boolean) => void;
  inputMode?: "numeric";
}) {
  return (
    <div>
      <Field label={label}>
        <input
          className={inputCls}
          inputMode={inputMode}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </Field>
      <label className="mt-1 flex items-center gap-2 text-xs text-muted">
        <input type="checkbox" checked={show} onChange={(e) => onToggle(e.target.checked)} />
        Show on brochure
      </label>
    </div>
  );
}
