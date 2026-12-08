"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useData } from "@/components/providers";
import { useStore } from "@/components/store";
import { parseYouTubeId, isValidYouTubeId, youTubeWatchUrl } from "@/lib/video/youtube";
import type { Building, Owner, Unit, UnitStatus } from "@/lib/types";

/**
 * Multi-owner building view (item 18). A sectional title building can carry
 * many owners, many property managers and many units, which the condensed
 * PropertyDetail card is too small for. This full-panel view lists every unit
 * with its owner and tenant, then the owners and property managers below.
 *
 * Ownership in this seed is at the building level (building.ownerIds), not per
 * unit. So the per-unit owner is resolved as best we can:
 *  - one building owner      -> that owner for every unit
 *  - owners count == units   -> owner[i] maps to unit[i] (sectional title order)
 *  - otherwise               -> all building owners, with a note that the
 *                               per-unit owner mapping is captured later
 * We never invent owner-to-unit links that are not in the data.
 */

const UNIT_STATUS_LABEL: Record<UnitStatus, string> = {
  available: "Available",
  let: "Let",
  for_sale: "For sale",
  owner_occupied: "Owner occupied",
};

const zar = new Intl.NumberFormat("en-ZA", { maximumFractionDigits: 0 });

const fmtDate = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString("en-ZA", { year: "numeric", month: "short", day: "numeric" })
    : "-";

type UnitOwner =
  | { kind: "single"; owner: Owner }
  | { kind: "all"; owners: Owner[] }
  | { kind: "none" };

export function MultiOwnerView({
  building,
  onBack,
}: {
  building: Building;
  onBack: () => void;
}) {
  const data = useData();
  const { updateBuilding } = useStore();

  // Branded walkthrough video ID, editable here too (this is the only view a
  // sectional title building ever opens in, so it must carry the field).
  const [editVid, setEditVid] = useState(false);
  const [vidDraft, setVidDraft] = useState(building.youtubeVideoId ?? "");

  function saveVid() {
    updateBuilding(building.id, { youtubeVideoId: parseYouTubeId(vidDraft) });
    setEditVid(false);
  }

  const owners = useMemo(
    () =>
      building.ownerIds
        .map((id) => data.owners.find((o) => o.id === id))
        .filter((o): o is Owner => Boolean(o)),
    [building.ownerIds, data.owners],
  );

  const managers = useMemo(
    () =>
      building.propertyManagerIds
        .map((id) => data.owners.find((o) => o.id === id))
        .filter((o): o is Owner => Boolean(o)),
    [building.propertyManagerIds, data.owners],
  );

  // Can we pin each unit to a single owner by sectional-title order? Only when
  // there is one owner, or exactly one owner per unit.
  const indexMapped = owners.length > 1 && owners.length === building.units.length;
  const ambiguous = owners.length > 1 && !indexMapped;

  function ownerForUnit(index: number): UnitOwner {
    if (owners.length === 0) return { kind: "none" };
    if (owners.length === 1) return { kind: "single", owner: owners[0] };
    if (indexMapped) return { kind: "single", owner: owners[index] };
    return { kind: "all", owners };
  }

  function tenantNameFor(u: Unit): string {
    const tenantId = u.lease?.tenantId ?? u.tenantId ?? null;
    const tenant = tenantId ? data.tenants.find((t) => t.id === tenantId) : null;
    return tenant?.name ?? "Vacant";
  }

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      {/* Header */}
      <div className="bg-gradient-to-br from-quay-blue to-quay-navy px-5 py-5 text-white">
        <button
          onClick={onBack}
          className="mb-3 text-xs font-semibold text-quay-light-blue hover:text-white"
        >
          &larr; Back to list
        </button>
        <h2 className="text-lg font-bold uppercase tracking-tight">{building.name}</h2>
        <p className="text-sm text-white/70">
          {building.address}
          {building.suburb ? `, ${building.suburb}` : ""}
        </p>
        <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
          <span className="rounded-full bg-white/15 px-3 py-1">
            {building.units.length} unit{building.units.length === 1 ? "" : "s"}
          </span>
          <span className="rounded-full bg-white/15 px-3 py-1">
            {owners.length} owner{owners.length === 1 ? "" : "s"}
          </span>
          <span className="rounded-full bg-white/15 px-3 py-1">
            {managers.length} property manager{managers.length === 1 ? "" : "s"}
          </span>
        </div>

        {/* Brand a walkthrough video, and the branded video ID for this building */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Link
            href={`/brand-video?name=${encodeURIComponent(building.name)}`}
            className="rounded-full border border-white/40 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
          >
            Brand a walkthrough video
          </Link>
          {!editVid && (
            <button
              onClick={() => {
                setVidDraft(building.youtubeVideoId ?? "");
                setEditVid(true);
              }}
              className="rounded-full border border-white/40 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
            >
              {building.youtubeVideoId ? "Edit video ID" : "Add video ID"}
            </button>
          )}
          {building.youtubeVideoId && !editVid && (
            <a
              href={youTubeWatchUrl(building.youtubeVideoId)}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-semibold text-quay-yellow underline"
            >
              Video: {building.youtubeVideoId}
            </a>
          )}
        </div>
        {editVid && (
          <div className="mt-2 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={vidDraft}
                onChange={(e) => setVidDraft(e.target.value)}
                placeholder="Paste the 11 character ID or the full YouTube link"
                className="w-full max-w-sm rounded-lg border border-white/30 bg-white px-3 py-1.5 text-sm text-ink outline-none"
              />
              <button
                onClick={saveVid}
                className="rounded-full bg-quay-yellow px-3 py-1.5 text-xs font-bold text-quay-navy"
              >
                Save
              </button>
              <button
                onClick={() => setEditVid(false)}
                className="rounded-full border border-white/40 px-3 py-1.5 text-xs font-semibold text-white"
              >
                Cancel
              </button>
            </div>
            {vidDraft.trim() !== "" && !isValidYouTubeId(vidDraft) && (
              <p className="text-[11px] text-quay-yellow">
                That does not look like a YouTube ID or link.
              </p>
            )}
          </div>
        )}
      </div>

      <div className="space-y-6 p-5">
        {/* Units: one row per unit, with its owner and tenant */}
        <section>
          <h3 className="h-title mb-2 text-sm">Units, owners and tenants</h3>

          {ambiguous && (
            <p className="mb-2 text-[11px] text-muted">
              This sectional title building has several owners. Per-unit owner mapping is captured
              later, so each unit lists all building owners for now.
            </p>
          )}

          <div className="card overflow-hidden p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                <thead>
                  <tr className="bg-quay-light-blue/25 text-[11px] uppercase tracking-wide text-quay-navy">
                    <th className="px-3 py-2 font-bold">Unit</th>
                    <th className="px-3 py-2 font-bold">Type</th>
                    <th className="px-3 py-2 font-bold">Size m2</th>
                    <th className="px-3 py-2 font-bold">Status</th>
                    <th className="px-3 py-2 font-bold">Owner</th>
                    <th className="px-3 py-2 font-bold">Tenant</th>
                    <th className="px-3 py-2 font-bold">Lease expiry</th>
                    <th className="px-3 py-2 font-bold">Video</th>
                  </tr>
                </thead>
                <tbody>
                  {building.units.length === 0 && (
                    <tr>
                      <td className="px-3 py-3 text-muted" colSpan={8}>
                        No units captured.
                      </td>
                    </tr>
                  )}
                  {building.units.map((u, i) => {
                    const uo = ownerForUnit(i);
                    const isLet = u.status === "let" || Boolean(u.tenantId) || Boolean(u.lease);
                    return (
                      <tr key={u.id} className="border-t border-line align-top">
                        <td className="px-3 py-2 font-semibold text-ink">{u.unitNo}</td>
                        <td className="px-3 py-2 text-muted">{u.unitType}</td>
                        <td className="px-3 py-2 text-muted">{zar.format(u.sizeSqm)}</td>
                        <td className="px-3 py-2">
                          <span className={`pill pill-${u.status} !px-2 !py-0.5 !text-[10px]`}>
                            {UNIT_STATUS_LABEL[u.status]}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-ink">
                          {uo.kind === "none" && <span className="text-muted">No owner on record</span>}
                          {uo.kind === "single" && uo.owner.companyName}
                          {uo.kind === "all" && (
                            <span className="text-muted">
                              {uo.owners.map((o) => o.companyName).join(", ")}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-ink">{tenantNameFor(u)}</td>
                        <td className="px-3 py-2 text-muted">
                          {isLet ? fmtDate(u.lease?.expiry) : "-"}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2">
                          <Link
                            href={`/brand-video?name=${encodeURIComponent(
                              `${building.name} Unit ${u.unitNo}`,
                            )}`}
                            className="text-xs font-semibold text-quay-blue hover:underline"
                          >
                            Brand
                          </Link>
                          {u.youtubeVideoId && (
                            <a
                              href={youTubeWatchUrl(u.youtubeVideoId)}
                              target="_blank"
                              rel="noreferrer"
                              className="ml-2 text-xs text-muted underline"
                            >
                              {u.youtubeVideoId}
                            </a>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Owners */}
        <section>
          <h3 className="h-title mb-2 text-sm">Owners</h3>
          {owners.length === 0 && <div className="text-sm text-muted">No owner on record.</div>}
          <div className="grid gap-2 sm:grid-cols-2">
            {owners.map((o) => (
              <PartyCard key={o.id} owner={o} />
            ))}
          </div>
        </section>

        {/* Property managers */}
        <section>
          <h3 className="h-title mb-2 text-sm">Property managers</h3>
          {managers.length === 0 && (
            <div className="text-sm text-muted">No property manager on record.</div>
          )}
          <div className="grid gap-2 sm:grid-cols-2">
            {managers.map((o) => (
              <PartyCard key={o.id} owner={o} />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

/** One owner or property manager: company, entity and contact details. */
function PartyCard({ owner }: { owner: Owner }) {
  return (
    <div className="card p-3">
      <div className="text-sm font-semibold text-ink">{owner.companyName}</div>
      {owner.entityName && owner.entityName !== owner.companyName && (
        <div className="text-xs text-muted">{owner.entityName}</div>
      )}
      <div className="mt-1 space-y-0.5 text-xs text-muted">
        {owner.contact && <div>Contact: {owner.contact}</div>}
        {owner.tel && <div>Tel: {owner.tel}</div>}
        {owner.cell && <div>Cell: {owner.cell}</div>}
        {owner.email && <div>Email: {owner.email}</div>}
        {!owner.contact && !owner.tel && !owner.cell && !owner.email && (
          <div>No contact captured.</div>
        )}
      </div>
    </div>
  );
}
