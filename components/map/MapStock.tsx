"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useData } from "@/components/providers";
import { useStore } from "@/components/store";
import { PropertyDetail } from "@/components/map/PropertyDetail";
import { MultiOwnerView } from "@/components/map/MultiOwnerView";
import type { Building, BuildingStatus, Owner, Unit, UnitType } from "@/lib/types";

// Leaflet touches `window`, so the map is client-only (no SSR).
const LeafletMap = dynamic(() => import("@/components/map/LeafletMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-surface-2 text-sm text-muted">
      Loading map...
    </div>
  ),
});

type Tab = "brief" | "owners" | "stock";

const STATUS_ORDER: BuildingStatus[] = ["available", "let", "for_sale"];
const STATUS_LABEL: Record<BuildingStatus, string> = {
  available: "Available",
  let: "Let",
  for_sale: "For sale",
};
const UNIT_STATUS_LABEL: Record<Unit["status"], string> = {
  available: "Available",
  let: "Let",
  for_sale: "For sale",
  owner_occupied: "Owner occupied",
};

const zar = new Intl.NumberFormat("en-ZA", { maximumFractionDigits: 0 });
const money = (n: number) => "R " + zar.format(n);
/** Rate per m2 if there is one, otherwise the sale price. */
function rateOrPrice(u: Unit): string {
  if (u.grossRentalPerSqm) return `${money(u.grossRentalPerSqm)}/m2`;
  if (u.salePrice) return money(u.salePrice);
  return "-";
}

/** Fit: 100, less distance from the size midpoint, less any amps shortfall. */
function fitScore(u: Unit, minSqm: number | null, maxSqm: number | null, minAmps: number | null): number {
  let score = 100;
  if (minSqm != null && maxSqm != null && maxSqm >= minSqm) {
    const mid = (minSqm + maxSqm) / 2;
    const half = (maxSqm - minSqm) / 2 || 1;
    const dist = Math.min(Math.abs(u.sizeSqm - mid) / half, 1);
    score -= dist * 30;
  }
  if (minAmps != null && minAmps > 0) {
    const a = u.amps ?? 0;
    if (a < minAmps) score -= ((minAmps - a) / minAmps) * 40;
  }
  return Math.max(0, Math.min(100, Math.round(score)));
}

const numOrNull = (s: string): number | null => {
  const n = Number(s);
  return s.trim() === "" || Number.isNaN(n) ? null : n;
};

/** Case-insensitive match against a building's street and street address. */
function matchesStreet(b: Building, q: string): boolean {
  return b.street.toLowerCase().includes(q) || b.address.toLowerCase().includes(q);
}

export function MapStock() {
  const data = useData();
  // Buildings come from the store so in-session edits are reflected here.
  const { buildings } = useStore();

  const [activeTab, setActiveTab] = useState<Tab>("brief");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  // Satellite on by default: the building view opens in satellite (item 13).
  const [satellite, setSatellite] = useState(true);
  const [activeStatuses, setActiveStatuses] = useState<Set<BuildingStatus>>(
    () => new Set(STATUS_ORDER),
  );

  // Brief filters
  const [minSqm, setMinSqm] = useState("");
  const [maxSqm, setMaxSqm] = useState("");
  const [minAmps, setMinAmps] = useState("");
  const [minYard, setMinYard] = useState("");
  const [type, setType] = useState<"Any" | UnitType>("Any");
  const [suburb, setSuburb] = useState("Any");
  // Brief lease-expiry window (item 11)
  const [expiryFrom, setExpiryFrom] = useState("");
  const [expiryTo, setExpiryTo] = useState("");

  // Owners (search now covers owner company name OR street, item 10)
  const [ownerSearch, setOwnerSearch] = useState("");
  const [selectedOwnerId, setSelectedOwnerId] = useState<string | null>(null);

  // Stock street search (item 10)
  const [stockSearch, setStockSearch] = useState("");

  const suburbs = useMemo(
    () => Array.from(new Set(buildings.map((b) => b.suburb))).sort(),
    [buildings],
  );

  const statusCounts = useMemo(() => {
    const c: Record<BuildingStatus, number> = { available: 0, let: 0, for_sale: 0 };
    for (const b of buildings) c[b.status]++;
    return c;
  }, [buildings]);

  // Pins: buildings passing the status chips and (if set) the owner filter.
  const pinBuildings = useMemo(() => {
    return buildings.filter((b) => {
      if (!activeStatuses.has(b.status)) return false;
      if (selectedOwnerId && !b.ownerIds.includes(selectedOwnerId)) return false;
      return true;
    });
  }, [buildings, activeStatuses, selectedOwnerId]);

  // Brief: every matching unit across buildings, ranked by fit.
  const briefMatches = useMemo(() => {
    const lo = numOrNull(minSqm);
    const hi = numOrNull(maxSqm);
    const amps = numOrNull(minAmps);
    const yard = numOrNull(minYard);
    const rows: { building: Building; unit: Unit; fit: number }[] = [];
    for (const b of buildings) {
      if (suburb !== "Any" && b.suburb !== suburb) continue;
      for (const u of b.units) {
        if (type !== "Any" && u.unitType !== type) continue;
        if (lo != null && u.sizeSqm < lo) continue;
        if (hi != null && u.sizeSqm > hi) continue;
        if (amps != null && (u.amps ?? 0) < amps) continue;
        // Min yard: a unit matches only if it has a yard and it is big enough.
        if (yard != null && (u.yardSqm == null || u.yardSqm < yard)) continue;
        rows.push({ building: b, unit: u, fit: fitScore(u, lo, hi, amps) });
      }
    }
    rows.sort((a, b) => b.fit - a.fit);
    return rows;
  }, [buildings, minSqm, maxSqm, minAmps, minYard, type, suburb]);

  // Let units whose lease expiry falls inside the window, oldest first.
  const expiryMatches = useMemo(() => {
    const from = expiryFrom.trim();
    const to = expiryTo.trim();
    if (!from && !to) return [];
    const rows: { building: Building; unit: Unit; tenantName: string; expiry: string }[] = [];
    for (const b of buildings) {
      for (const u of b.units) {
        const exp = u.lease?.expiry;
        if (!exp) continue;
        // ISO yyyy-mm-dd compares chronologically as a string; bounds inclusive.
        if (from && exp < from) continue;
        if (to && exp > to) continue;
        const tenantId = u.lease?.tenantId ?? u.tenantId ?? null;
        const tenant = tenantId ? data.tenants.find((t) => t.id === tenantId) : null;
        rows.push({ building: b, unit: u, tenantName: tenant?.name ?? "Unknown tenant", expiry: exp });
      }
    }
    rows.sort((a, b) => a.expiry.localeCompare(b.expiry));
    return rows;
  }, [buildings, data.tenants, expiryFrom, expiryTo]);

  const owners = useMemo(() => {
    const q = ownerSearch.trim().toLowerCase();
    return data.owners
      .map((o) => {
        const owned = buildings.filter((b) => b.ownerIds.includes(o.id));
        return { owner: o, count: owned.length, owned };
      })
      .filter((x) => x.count > 0)
      // Owners tab search matches company name OR a street the owner holds.
      .filter((x) =>
        q
          ? x.owner.companyName.toLowerCase().includes(q) ||
            x.owned.some((b) => matchesStreet(b, q))
          : true,
      )
      .sort((a, b) => a.owner.companyName.localeCompare(b.owner.companyName));
  }, [data.owners, buildings, ownerSearch]);

  // Street search results for the Owners tab: matching buildings with their
  // landlords (ownerIds resolved) and units listed underneath.
  const streetBuildings = useMemo(() => {
    const q = ownerSearch.trim().toLowerCase();
    if (!q) return [];
    return buildings
      .filter((b) => matchesStreet(b, q))
      .map((b) => ({
        building: b,
        landlords: b.ownerIds
          .map((id) => data.owners.find((o) => o.id === id))
          .filter((o): o is Owner => Boolean(o)),
      }));
  }, [buildings, data.owners, ownerSearch]);

  const allUnits = useMemo(() => {
    const rows: { building: Building; unit: Unit }[] = [];
    for (const b of buildings) for (const u of b.units) rows.push({ building: b, unit: u });
    return rows;
  }, [buildings]);

  // Stock tab: filter units to those whose building street/address matches.
  const stockUnits = useMemo(() => {
    const q = stockSearch.trim().toLowerCase();
    if (!q) return allUnits;
    return allUnits.filter(({ building }) => matchesStreet(building, q));
  }, [allUnits, stockSearch]);

  const selectedBuilding = selectedId ? buildings.find((b) => b.id === selectedId) ?? null : null;

  function select(id: string) {
    setSelectedId(id);
    setFocusId(id);
  }

  function toggleStatus(s: BuildingStatus) {
    setActiveStatuses((prev) => {
      const next = new Set(prev);
      if (next.has(s)) next.delete(s);
      else next.add(s);
      return next;
    });
  }

  function selectOwner(ownerId: string) {
    setSelectedOwnerId(ownerId);
    const first = buildings.find((b) => b.ownerIds.includes(ownerId));
    if (first) select(first.id);
  }

  return (
    <div className="flex h-[calc(100dvh-56px)] flex-col overflow-hidden md:h-[calc(100vh-56px)] md:flex-row">
      {/* Sidebar: stacks above the map on phones, fixed column from md up. */}
      <aside className="flex h-[42vh] w-full flex-col border-b border-line bg-surface md:h-full md:w-[380px] md:border-b-0 md:border-r">
        {selectedBuilding ? (
          // A sectional title building with more than one owner opens the
          // full-panel multi-owner view (item 18); others use PropertyDetail.
          selectedBuilding.ownerIds.length > 1 ? (
            <MultiOwnerView building={selectedBuilding} onBack={() => setSelectedId(null)} />
          ) : (
            <PropertyDetail building={selectedBuilding} onBack={() => setSelectedId(null)} />
          )
        ) : (
          <>
            {/* Tabs */}
            <div className="flex gap-1 border-b border-line p-3">
              {(["brief", "owners", "stock"] as Tab[]).map((t) => (
                <button
                  key={t}
                  onClick={() => setActiveTab(t)}
                  className={`pill cursor-pointer capitalize ${
                    activeTab === t ? "bg-quay-blue text-white" : "bg-surface-2 text-muted hover:text-ink"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-3">
              {activeTab === "brief" && (
                <BriefTab
                  minSqm={minSqm}
                  maxSqm={maxSqm}
                  minAmps={minAmps}
                  minYard={minYard}
                  type={type}
                  suburb={suburb}
                  suburbs={suburbs}
                  matches={briefMatches}
                  expiryFrom={expiryFrom}
                  expiryTo={expiryTo}
                  expiryMatches={expiryMatches}
                  setMinSqm={setMinSqm}
                  setMaxSqm={setMaxSqm}
                  setMinAmps={setMinAmps}
                  setMinYard={setMinYard}
                  setType={setType}
                  setSuburb={setSuburb}
                  setExpiryFrom={setExpiryFrom}
                  setExpiryTo={setExpiryTo}
                  onSelect={select}
                />
              )}

              {activeTab === "owners" && (
                <div className="space-y-3">
                  <input
                    value={ownerSearch}
                    onChange={(e) => setOwnerSearch(e.target.value)}
                    placeholder="Search owners or street"
                    className="w-full rounded-full border border-line px-4 py-2 text-sm outline-none focus:border-quay-blue"
                  />
                  {selectedOwnerId && (
                    <button
                      onClick={() => setSelectedOwnerId(null)}
                      className="text-xs font-semibold text-quay-blue hover:underline"
                    >
                      Clear owner filter
                    </button>
                  )}
                  <div className="space-y-1">
                    {owners.map(({ owner, count }) => (
                      <button
                        key={owner.id}
                        onClick={() => selectOwner(owner.id)}
                        className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left hover:bg-surface-2 ${
                          selectedOwnerId === owner.id ? "bg-surface-2 ring-1 ring-quay-blue" : ""
                        }`}
                      >
                        <span className="text-sm font-medium text-ink">{owner.companyName}</span>
                        <span className="text-xs text-muted">{count} building{count === 1 ? "" : "s"}</span>
                      </button>
                    ))}
                    {owners.length === 0 && <div className="text-sm text-muted">No owners match.</div>}
                  </div>

                  {/* Street search: matching buildings, their landlords and units. */}
                  {streetBuildings.length > 0 && (
                    <div className="space-y-2 border-t border-line pt-3">
                      <h3 className="h-title text-sm">Buildings on matching streets</h3>
                      {streetBuildings.map(({ building, landlords }) => (
                        <div key={building.id} className="rounded-lg bg-surface-2 p-2">
                          <button
                            onClick={() => select(building.id)}
                            className="w-full text-left"
                          >
                            <div className="text-sm font-medium text-ink">{building.name}</div>
                            <div className="text-xs text-muted">{building.street}, {building.suburb}</div>
                          </button>
                          <div className="mt-1 text-[11px] text-muted">
                            {landlords.length > 0
                              ? landlords.map((o) => o.companyName).join(", ")
                              : "No landlord on record"}
                          </div>
                          <div className="mt-1 space-y-0.5">
                            {building.units.map((unit) => (
                              <button
                                key={unit.id}
                                onClick={() => select(building.id)}
                                className="flex w-full items-center justify-between gap-2 rounded px-2 py-1 text-left hover:bg-surface"
                              >
                                <span className="truncate text-xs text-ink">
                                  Unit {unit.unitNo}, {zar.format(unit.sizeSqm)} m2
                                </span>
                                <span className={`pill pill-${unit.status} !px-2 !py-0.5 !text-[10px]`}>
                                  {UNIT_STATUS_LABEL[unit.status]}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeTab === "stock" && (
                <div className="space-y-3">
                  <input
                    value={stockSearch}
                    onChange={(e) => setStockSearch(e.target.value)}
                    placeholder="Search by street"
                    className="w-full rounded-full border border-line px-4 py-2 text-sm outline-none focus:border-quay-blue"
                  />
                  <div className="space-y-1">
                    {stockUnits.map(({ building, unit }) => (
                      <button
                        key={unit.id}
                        onClick={() => select(building.id)}
                        className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left hover:bg-surface-2"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-ink">{building.name}</div>
                          <div className="truncate text-xs text-muted">
                            {building.suburb}, Unit {unit.unitNo}, {zar.format(unit.sizeSqm)} m2
                            {unit.amps ? `, ${unit.amps}A` : ""}
                          </div>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <span className={`pill pill-${unit.status} !px-2 !py-0.5 !text-[10px]`}>
                            {UNIT_STATUS_LABEL[unit.status]}
                          </span>
                          <span className="whitespace-nowrap text-xs text-muted">{rateOrPrice(unit)}</span>
                        </div>
                      </button>
                    ))}
                    {stockUnits.length === 0 && <div className="text-sm text-muted">No units match.</div>}
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </aside>

      {/* Map */}
      <div className="relative flex-1">
        {/* Floating status + satellite chips */}
        <div className="pointer-events-none absolute left-3 top-3 z-[500] flex flex-wrap gap-2">
          {STATUS_ORDER.map((s) => {
            const on = activeStatuses.has(s);
            return (
              <button
                key={s}
                onClick={() => toggleStatus(s)}
                className={`pointer-events-auto rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-wide shadow-sm transition ${
                  on
                    ? "border-transparent bg-quay-blue text-white"
                    : "border-line bg-surface/90 text-muted hover:text-ink"
                }`}
              >
                {STATUS_LABEL[s]} {statusCounts[s]}
              </button>
            );
          })}
          <button
            onClick={() => setSatellite((v) => !v)}
            className={`pointer-events-auto rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-wide shadow-sm transition ${
              satellite
                ? "border-transparent bg-quay-navy text-white"
                : "border-line bg-surface/90 text-muted hover:text-ink"
            }`}
          >
            Satellite
          </button>
        </div>

        <LeafletMap
          buildings={pinBuildings}
          selectedId={selectedId}
          onSelect={select}
          focusId={focusId}
          satellite={satellite}
        />
      </div>
    </div>
  );
}

/* -------- Brief tab -------- */

interface BriefTabProps {
  minSqm: string;
  maxSqm: string;
  minAmps: string;
  minYard: string;
  type: "Any" | UnitType;
  suburb: string;
  suburbs: string[];
  matches: { building: Building; unit: Unit; fit: number }[];
  expiryFrom: string;
  expiryTo: string;
  expiryMatches: { building: Building; unit: Unit; tenantName: string; expiry: string }[];
  setMinSqm: (v: string) => void;
  setMaxSqm: (v: string) => void;
  setMinAmps: (v: string) => void;
  setMinYard: (v: string) => void;
  setType: (v: "Any" | UnitType) => void;
  setSuburb: (v: string) => void;
  setExpiryFrom: (v: string) => void;
  setExpiryTo: (v: string) => void;
  onSelect: (id: string) => void;
}

function BriefTab(p: BriefTabProps) {
  const inputCls = "w-full rounded-lg border border-line px-3 py-2 text-sm outline-none focus:border-quay-blue";
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        <label className="space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-muted">Min m2</span>
          <input type="number" value={p.minSqm} onChange={(e) => p.setMinSqm(e.target.value)} className={inputCls} />
        </label>
        <label className="space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-muted">Max m2</span>
          <input type="number" value={p.maxSqm} onChange={(e) => p.setMaxSqm(e.target.value)} className={inputCls} />
        </label>
        <label className="space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-muted">Min amps</span>
          <input type="number" value={p.minAmps} onChange={(e) => p.setMinAmps(e.target.value)} className={inputCls} />
        </label>
        <label className="space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-muted">Min yard m2</span>
          <input type="number" value={p.minYard} onChange={(e) => p.setMinYard(e.target.value)} className={inputCls} />
        </label>
        <label className="space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-muted">Type</span>
          <select value={p.type} onChange={(e) => p.setType(e.target.value as "Any" | UnitType)} className={inputCls}>
            {["Any", "Industrial", "Office", "Warehouse", "Retail"].map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-muted">Suburb</span>
          <select value={p.suburb} onChange={(e) => p.setSuburb(e.target.value)} className={inputCls}>
            <option value="Any">Any</option>
            {p.suburbs.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>

      <div>
        <div className="flex items-baseline justify-between">
          <h3 className="h-title text-sm">{p.matches.length} units fit</h3>
          <span className="text-xs text-muted">Ranked by fit</span>
        </div>
        <div className="mt-2 space-y-1">
          {p.matches.map(({ building, unit, fit }) => (
            <button
              key={unit.id}
              onClick={() => p.onSelect(building.id)}
              className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left hover:bg-surface-2"
            >
              <div className="min-w-0">
                <div className="truncate text-sm font-medium text-ink">{building.name}</div>
                <div className="truncate text-xs text-muted">{building.suburb}, Unit {unit.unitNo}</div>
                <div className="truncate text-xs text-muted">
                  {zar.format(unit.sizeSqm)} m2, {unit.amps ?? 0}A, {unit.unitType}
                </div>
              </div>
              <div className="shrink-0 text-right">
                <div className="text-xl font-bold text-quay-blue">{fit}%</div>
                <div className="whitespace-nowrap text-[11px] text-muted">{rateOrPrice(unit)}</div>
              </div>
            </button>
          ))}
          {p.matches.length === 0 && <div className="text-sm text-muted">No units match the brief.</div>}
        </div>
      </div>

      {/* Lease-expiry window: let units expiring in the chosen range to call. */}
      <div className="space-y-2 border-t border-line pt-3">
        <h3 className="h-title text-sm">Lease expiries in window</h3>
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-muted">Expiry from</span>
            <input type="date" value={p.expiryFrom} onChange={(e) => p.setExpiryFrom(e.target.value)} className={inputCls} />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-muted">Expiry to</span>
            <input type="date" value={p.expiryTo} onChange={(e) => p.setExpiryTo(e.target.value)} className={inputCls} />
          </label>
        </div>
        {(p.expiryFrom || p.expiryTo) && (
          <div className="space-y-1">
            {p.expiryMatches.map(({ building, unit, tenantName, expiry }) => (
              <button
                key={unit.id}
                onClick={() => p.onSelect(building.id)}
                className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left hover:bg-surface-2"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-ink">{building.name}</div>
                  <div className="truncate text-xs text-muted">{building.suburb}, Unit {unit.unitNo}</div>
                  <div className="truncate text-xs text-muted">{tenantName}</div>
                </div>
                <div className="shrink-0 whitespace-nowrap text-xs font-semibold text-quay-blue">{expiry}</div>
              </button>
            ))}
            {p.expiryMatches.length === 0 && (
              <div className="text-sm text-muted">No leases expire in that window.</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
