"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useStore } from "@/components/store";
import { useAuth } from "@/components/providers";
import type { Building, BuildingStatus, PropertyType, Unit } from "@/lib/types";

/**
 * Quick add: the on-the-road capture flow for brokers cold-walking a street.
 *
 * Mobile first, large tap targets, one column. Five self-contained cards:
 * drop a building at the broker's GPS position, take photos with the phone
 * camera, capture a contact, add a note, and search stock against a brief.
 *
 * Everything here is in-session (DATA_MODE=fictional). Contact details are
 * captured by the broker on site, never pulled from a tracing tool.
 */

const zar = new Intl.NumberFormat("en-ZA", { maximumFractionDigits: 0 });
const money = (n: number) => "R " + zar.format(n);

/** Rate per m2 if there is one, otherwise the sale price. */
function rateOrPrice(u: Unit): string {
  if (u.grossRentalPerSqm) return `${money(u.grossRentalPerSqm)}/m2`;
  if (u.salePrice) return money(u.salePrice);
  return "-";
}

const numOrNull = (s: string): number | null => {
  const n = Number(s);
  return s.trim() === "" || Number.isNaN(n) ? null : n;
};

const inputCls =
  "w-full rounded-xl border border-line px-4 py-3 text-base outline-none focus:border-quay-blue";
const labelCls =
  "block text-[11px] font-semibold uppercase tracking-wide text-muted";

export default function QuickAddPage() {
  const { buildings, addBuilding, addNote, addPhotos } = useStore();
  const { user } = useAuth();
  const author = user?.name ?? "You";

  // The building the photo, contact and note cards act on. Set when a building
  // is added here, or chosen from the dropdown of existing stock.
  const [activeBuildingId, setActiveBuildingId] = useState<string | null>(null);
  const activeBuilding = activeBuildingId
    ? buildings.find((b) => b.id === activeBuildingId) ?? null
    : null;

  return (
    <div className="mx-auto w-full max-w-xl space-y-4 px-4 py-5">
      <div>
        <h1 className="h-title text-2xl">Quick add</h1>
        <p className="mt-1 text-sm text-muted">
          Capture a building, photos, a contact and a note while you walk the street.
        </p>
      </div>

      <AddBuildingCard
        onAdded={(id) => setActiveBuildingId(id)}
        addBuilding={addBuilding}
      />

      <ActiveBuildingPicker
        buildings={buildings}
        activeBuildingId={activeBuildingId}
        onChange={setActiveBuildingId}
      />

      <PhotosCard building={activeBuilding} addPhotos={addPhotos} />

      <ContactCard
        building={activeBuilding}
        onCapture={(text) => activeBuilding && addNote(activeBuilding.id, author, text)}
      />

      <NoteCard
        building={activeBuilding}
        onAdd={(text) => activeBuilding && addNote(activeBuilding.id, author, text)}
      />

      <StockSearchCard buildings={buildings} />
    </div>
  );
}

/* -------- 1. Add a building at my position -------- */

function AddBuildingCard({
  onAdded,
  addBuilding,
}: {
  onAdded: (id: string) => void;
  addBuilding: ReturnType<typeof useStore>["addBuilding"];
}) {
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");
  const [locating, setLocating] = useState(false);
  const [geoMsg, setGeoMsg] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [street, setStreet] = useState("");
  const [address, setAddress] = useState("");
  const [suburb, setSuburb] = useState("");
  const [propertyType, setPropertyType] = useState<PropertyType>("Freehold");
  const [status, setStatus] = useState<BuildingStatus>("available");

  const [savedId, setSavedId] = useState<string | null>(null);

  function capturePosition() {
    setGeoMsg(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoMsg("Location is not available on this device. Enter the coordinates by hand below.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(6));
        setLng(pos.coords.longitude.toFixed(6));
        setLocating(false);
        setGeoMsg(null);
      },
      () => {
        setLocating(false);
        setGeoMsg("Location was denied or timed out. Enter the coordinates by hand below.");
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  const latNum = numOrNull(lat);
  const lngNum = numOrNull(lng);
  const canSave = name.trim() !== "" && latNum != null && lngNum != null;

  function save() {
    if (!canSave || latNum == null || lngNum == null) return;
    const id = addBuilding({
      name: name.trim(),
      street: street.trim(),
      address: address.trim(),
      suburb: suburb.trim(),
      city: "Cape Town",
      province: "Western Cape",
      lat: latNum,
      lng: lngNum,
      propertyType,
      status,
      ownerIds: [],
      propertyManagerIds: [],
    });
    setSavedId(id);
    onAdded(id);
    // Reset the text fields but keep the captured position for a nearby add.
    setName("");
    setStreet("");
    setAddress("");
    setSuburb("");
  }

  return (
    <section className="card space-y-4 p-4">
      <h2 className="h-title text-base">Add a building at my position</h2>

      <button
        type="button"
        onClick={capturePosition}
        disabled={locating}
        className="btn btn-primary w-full py-4 text-base disabled:opacity-60"
      >
        {locating ? "Getting position..." : "Use my current position"}
      </button>

      {latNum != null && lngNum != null && (
        <div className="rounded-xl bg-surface-2 px-4 py-3 text-sm text-ink">
          Captured: <b>{latNum.toFixed(6)}</b>, <b>{lngNum.toFixed(6)}</b>
        </div>
      )}

      {geoMsg && (
        <p className="rounded-xl bg-quay-yellow/20 px-4 py-3 text-sm text-quay-navy">{geoMsg}</p>
      )}

      <div className="grid grid-cols-2 gap-3">
        <label className="space-y-1">
          <span className={labelCls}>Latitude</span>
          <input
            inputMode="decimal"
            value={lat}
            onChange={(e) => setLat(e.target.value)}
            placeholder="-33.925"
            className={inputCls}
          />
        </label>
        <label className="space-y-1">
          <span className={labelCls}>Longitude</span>
          <input
            inputMode="decimal"
            value={lng}
            onChange={(e) => setLng(e.target.value)}
            placeholder="18.423"
            className={inputCls}
          />
        </label>
      </div>

      <label className="block space-y-1">
        <span className={labelCls}>Building name</span>
        <input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
      </label>

      <label className="block space-y-1">
        <span className={labelCls}>Street</span>
        <input value={street} onChange={(e) => setStreet(e.target.value)} className={inputCls} />
      </label>

      <label className="block space-y-1">
        <span className={labelCls}>Address</span>
        <input value={address} onChange={(e) => setAddress(e.target.value)} className={inputCls} />
      </label>

      <label className="block space-y-1">
        <span className={labelCls}>Suburb</span>
        <input value={suburb} onChange={(e) => setSuburb(e.target.value)} className={inputCls} />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="space-y-1">
          <span className={labelCls}>Property type</span>
          <select
            value={propertyType}
            onChange={(e) => setPropertyType(e.target.value as PropertyType)}
            className={inputCls}
          >
            <option value="Freehold">Freehold</option>
            <option value="Sectional Title">Sectional Title</option>
          </select>
        </label>
        <label className="space-y-1">
          <span className={labelCls}>Status</span>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as BuildingStatus)}
            className={inputCls}
          >
            <option value="available">Available</option>
            <option value="let">Let</option>
            <option value="for_sale">For sale</option>
          </select>
        </label>
      </div>

      <button
        type="button"
        onClick={save}
        disabled={!canSave}
        className="btn btn-yellow w-full py-4 text-base disabled:opacity-50"
      >
        Save building
      </button>

      {savedId && (
        <div className="rounded-xl bg-surface-2 px-4 py-3 text-sm">
          <div className="text-ink">
            Saved as <b>{savedId}</b>. It is now the active building below.
          </div>
          <Link href="/map" className="mt-1 inline-block font-semibold text-quay-blue hover:underline">
            View on map
          </Link>
        </div>
      )}
    </section>
  );
}

/* -------- Active building picker (shared by photos, contact, note) -------- */

function ActiveBuildingPicker({
  buildings,
  activeBuildingId,
  onChange,
}: {
  buildings: Building[];
  activeBuildingId: string | null;
  onChange: (id: string | null) => void;
}) {
  return (
    <section className="card space-y-2 p-4">
      <label className="space-y-1">
        <span className={labelCls}>Active building</span>
        <select
          value={activeBuildingId ?? ""}
          onChange={(e) => onChange(e.target.value || null)}
          className={inputCls}
        >
          <option value="">Pick a building...</option>
          {buildings.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name} {b.suburb ? `, ${b.suburb}` : ""}
            </option>
          ))}
        </select>
      </label>
      <p className="text-xs text-muted">
        Photos, contacts and notes below attach to this building.
      </p>
    </section>
  );
}

/* -------- 2. Take photos -------- */

function PhotosCard({
  building,
  addPhotos,
}: {
  building: Building | null;
  addPhotos: ReturnType<typeof useStore>["addPhotos"];
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [count, setCount] = useState(0);

  function onFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!building || !files || files.length === 0) return;
    const list = Array.from(files);
    const readers = list.map(
      (file) =>
        new Promise<{ url: string; name: string }>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve({ url: String(reader.result), name: file.name });
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(file);
        }),
    );
    Promise.all(readers)
      .then((loaded) => {
        addPhotos(building.id, null, loaded);
        setCount((c) => c + loaded.length);
      })
      .catch(() => {
        /* ignore a failed read, the broker can retry */
      });
    // Clear so the same file can be picked again.
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <section className="card space-y-3 p-4">
      <h2 className="h-title text-base">Take photos</h2>
      {building ? (
        <>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            capture="environment"
            multiple
            onChange={onFiles}
            className="block w-full text-sm text-muted file:mr-3 file:rounded-full file:border-0 file:bg-quay-blue file:px-4 file:py-3 file:text-sm file:font-semibold file:text-white"
          />
          <p className="text-xs text-muted">
            Added {count} photo{count === 1 ? "" : "s"} to {building.name}. Choose which go on the
            brochure later.
          </p>
        </>
      ) : (
        <p className="text-sm text-muted">Add or pick a building first.</p>
      )}
    </section>
  );
}

/* -------- 3. Add a contact -------- */

function ContactCard({
  building,
  onCapture,
}: {
  building: Building | null;
  onCapture: (text: string) => void;
}) {
  const [name, setName] = useState("");
  const [cell, setCell] = useState("");
  const [email, setEmail] = useState("");
  const [saved, setSaved] = useState(false);

  const canSave = Boolean(building) && name.trim() !== "";

  function save() {
    if (!canSave) return;
    onCapture("Contact captured: " + name.trim() + ", " + cell.trim() + ", " + email.trim());
    setName("");
    setCell("");
    setEmail("");
    setSaved(true);
  }

  return (
    <section className="card space-y-3 p-4">
      <h2 className="h-title text-base">Add a contact</h2>
      {building ? (
        <>
          <label className="block space-y-1">
            <span className={labelCls}>Name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
          </label>
          <label className="block space-y-1">
            <span className={labelCls}>Cell</span>
            <input
              inputMode="tel"
              value={cell}
              onChange={(e) => setCell(e.target.value)}
              className={inputCls}
            />
          </label>
          <label className="block space-y-1">
            <span className={labelCls}>Email</span>
            <input
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputCls}
            />
          </label>
          <button
            type="button"
            onClick={save}
            disabled={!canSave}
            className="btn btn-primary w-full py-4 text-base disabled:opacity-50"
          >
            Capture contact
          </button>
          {saved && <p className="text-xs text-muted">Contact captured as a note on {building.name}.</p>}
          <p className="text-xs text-muted">
            Contact details are captured by the broker on site, never pulled from a tracing tool.
          </p>
        </>
      ) : (
        <p className="text-sm text-muted">Add or pick a building first.</p>
      )}
    </section>
  );
}

/* -------- 4. Add a note -------- */

function NoteCard({
  building,
  onAdd,
}: {
  building: Building | null;
  onAdd: (text: string) => void;
}) {
  const [text, setText] = useState("");
  const [saved, setSaved] = useState(false);

  const canSave = Boolean(building) && text.trim() !== "";

  function save() {
    if (!canSave) return;
    onAdd(text.trim());
    setText("");
    setSaved(true);
  }

  return (
    <section className="card space-y-3 p-4">
      <h2 className="h-title text-base">Add a note</h2>
      {building ? (
        <>
          <textarea
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setSaved(false);
            }}
            rows={4}
            placeholder="What you saw, who you spoke to, next step..."
            className={inputCls}
          />
          <button
            type="button"
            onClick={save}
            disabled={!canSave}
            className="btn btn-primary w-full py-4 text-base disabled:opacity-50"
          >
            Add note
          </button>
          {saved && <p className="text-xs text-muted">Note added to {building.name}.</p>}
        </>
      ) : (
        <p className="text-sm text-muted">Add or pick a building first.</p>
      )}
    </section>
  );
}

/* -------- 5. Search stock against a brief -------- */

function StockSearchCard({ buildings }: { buildings: Building[] }) {
  const [minSqm, setMinSqm] = useState("");
  const [maxSqm, setMaxSqm] = useState("");
  const [minAmps, setMinAmps] = useState("");
  const [suburb, setSuburb] = useState("");

  const matches = useMemo(() => {
    const lo = numOrNull(minSqm);
    const hi = numOrNull(maxSqm);
    const amps = numOrNull(minAmps);
    const sub = suburb.trim().toLowerCase();
    const rows: { building: Building; unit: Unit }[] = [];
    for (const b of buildings) {
      if (sub && !b.suburb.toLowerCase().includes(sub)) continue;
      for (const u of b.units) {
        // Only stock a broker can place: available or for sale.
        if (u.status !== "available" && u.status !== "for_sale") continue;
        if (lo != null && u.sizeSqm < lo) continue;
        if (hi != null && u.sizeSqm > hi) continue;
        if (amps != null && (u.amps ?? 0) < amps) continue;
        rows.push({ building: b, unit: u });
      }
    }
    return rows;
  }, [buildings, minSqm, maxSqm, minAmps, suburb]);

  return (
    <section className="card space-y-3 p-4">
      <h2 className="h-title text-base">Search stock against a brief</h2>
      <div className="grid grid-cols-2 gap-3">
        <label className="space-y-1">
          <span className={labelCls}>Min m2</span>
          <input
            type="number"
            inputMode="numeric"
            value={minSqm}
            onChange={(e) => setMinSqm(e.target.value)}
            className={inputCls}
          />
        </label>
        <label className="space-y-1">
          <span className={labelCls}>Max m2</span>
          <input
            type="number"
            inputMode="numeric"
            value={maxSqm}
            onChange={(e) => setMaxSqm(e.target.value)}
            className={inputCls}
          />
        </label>
        <label className="space-y-1">
          <span className={labelCls}>Min amps</span>
          <input
            type="number"
            inputMode="numeric"
            value={minAmps}
            onChange={(e) => setMinAmps(e.target.value)}
            className={inputCls}
          />
        </label>
        <label className="space-y-1">
          <span className={labelCls}>Suburb</span>
          <input value={suburb} onChange={(e) => setSuburb(e.target.value)} className={inputCls} />
        </label>
      </div>

      <div className="flex items-baseline justify-between">
        <h3 className="h-title text-sm">{matches.length} units match</h3>
        <Link href="/map" className="text-xs font-semibold text-quay-blue hover:underline">
          Open map
        </Link>
      </div>

      <div className="space-y-1">
        {matches.map(({ building, unit }) => (
          <Link
            key={unit.id}
            href="/map"
            className="flex items-center justify-between gap-3 rounded-xl px-3 py-3 hover:bg-surface-2"
          >
            <div className="min-w-0">
              <div className="truncate text-sm font-medium text-ink">{building.name}</div>
              <div className="truncate text-xs text-muted">
                {building.suburb}, Unit {unit.unitNo}, {zar.format(unit.sizeSqm)} m2
                {unit.amps ? `, ${unit.amps}A` : ""}
              </div>
            </div>
            <span className="shrink-0 whitespace-nowrap text-xs text-muted">{rateOrPrice(unit)}</span>
          </Link>
        ))}
        {matches.length === 0 && <div className="text-sm text-muted">No units match the brief.</div>}
      </div>
    </section>
  );
}
