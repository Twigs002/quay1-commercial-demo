"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useData, useAuth } from "@/components/providers";
import { useStore, fieldVisibilityFor } from "@/components/store";
import type { Building, Unit, UnitStatus } from "@/lib/types";
import {
  brochureCss,
  renderBrochureBody,
  renderBrochureDocument,
  buildWhatsappMessage,
  whatsappUrl,
  buildEmailDraft,
  mailtoUrl,
  type BrochureBrokerBlock,
  type BrochureFact,
  type BrochureModel,
  type BrochurePage,
  type BrochurePhoto,
  type BrochureUnitRow,
} from "@/lib/brochure";

/**
 * Full-screen brochure builder and preview (items 8, 15, 16, 17).
 *
 * Two modes, selected by which prop is passed:
 *   Brochure({ building, onClose })  single building brochure. Left panel is the
 *                                    interactive builder: photo picker, the
 *                                    Description (the renamed "Headline note"),
 *                                    and the per-broker "Show broker block".
 *   Brochure({ units, onClose })     combined brochure, ONE page per unit (each
 *                                    unit resolved to its building), capped at
 *                                    10 pages. If more than 10 units are passed,
 *                                    the first 10 are included and a clear note
 *                                    is shown. The caller for this mode is the
 *                                    Brief "units fit" list; it is not wired here.
 *
 * The right side is a live A4 preview, scaled to fit, built from lib/brochure.ts
 * so it is byte-for-byte what the printed PDF shows. Download / Print opens a new
 * window and prints client-side (free, no key). Share buttons only ever open a
 * pre-filled, editable draft (WhatsApp or the broker's mail client). Nothing
 * sends automatically.
 */

export type BrochureProps =
  | { building: Building; units?: undefined; onClose: () => void }
  | { units: Unit[]; building?: undefined; onClose: () => void };

const MAX_UNIT_PAGES = 10;
const RECOMMENDED_PHOTOS = 6;
const A4_WIDTH_PX = 793.7; // 210mm at 96dpi

const STATUS_LABEL: Record<UnitStatus, string> = {
  available: "Available",
  let: "Let",
  for_sale: "For sale",
  owner_occupied: "Owner occupied",
};

const zar = new Intl.NumberFormat("en-ZA", { maximumFractionDigits: 0 });
const money = (n: number) => "R " + zar.format(n);
const sqm = (n: number) => `${zar.format(n)} m2`;

function unitPrice(u: Unit): string {
  if (u.salePrice) return money(u.salePrice);
  if (u.grossRentalPerSqm) return `${money(u.grossRentalPerSqm)}/m2`;
  return "-";
}

function location(b: Building): string {
  return [b.suburb, b.city, b.province].filter(Boolean).join(", ");
}

/** Building-level key facts: floor size (GLA), land size (erf), zoning, parking, security. */
function buildingFacts(b: Building): BrochureFact[] {
  const facts: BrochureFact[] = [];
  if (b.gla != null) facts.push({ label: "Floor size (GLA)", value: sqm(b.gla) });
  if (b.erfSize != null) facts.push({ label: "Land size (erf)", value: sqm(b.erfSize) });
  if (b.zoning) facts.push({ label: "Zoning", value: b.zoning });
  if (b.parking) facts.push({ label: "Parking", value: b.parking });
  if (b.security) facts.push({ label: "Security", value: b.security });
  return facts;
}

/**
 * Internal unit fields that the broker toggled on for this unit. amps, yard,
 * roller shutters and security are off the brochure by default (amps especially,
 * item 12), so nothing here shows unless it was turned on via fieldVisibilityFor.
 */
function unitInternalFacts(
  u: Unit,
  vis: ReturnType<typeof fieldVisibilityFor>,
  prefix = "",
): BrochureFact[] {
  const facts: BrochureFact[] = [];
  const p = prefix ? `${prefix} ` : "";
  if (vis.amps && u.amps != null) facts.push({ label: `${p}Amps`, value: String(u.amps) });
  if (vis.yardSqm && u.yardSqm != null) facts.push({ label: `${p}Yard size`, value: sqm(u.yardSqm) });
  if (vis.rollerShutters && u.rollerShutters)
    facts.push({ label: `${p}Roller shutters`, value: u.rollerShutters });
  if (vis.security && u.security) facts.push({ label: `${p}Security`, value: u.security });
  return facts;
}

function unitRow(u: Unit): BrochureUnitRow {
  return {
    unitNo: u.unitNo,
    unitType: u.unitType,
    size: sqm(u.sizeSqm),
    price: unitPrice(u),
    status: STATUS_LABEL[u.status],
  };
}

export function Brochure(props: BrochureProps) {
  const { onClose } = props;
  const data = useData();
  const { user } = useAuth();
  const { buildings, fieldVisibility, updateBuilding, setPhotoOnBrochure } = useStore();

  const isBuildingMode = props.building !== undefined;

  // Always read the latest building from the store so edits reflect live.
  const building = isBuildingMode
    ? buildings.find((x) => x.id === props.building!.id) ?? props.building!
    : null;

  // Resolve each passed unit to its (latest) building for the combined mode.
  const unitPairs = useMemo(() => {
    if (isBuildingMode) return [];
    const pairs: { unit: Unit; building: Building }[] = [];
    for (const u of props.units!) {
      const b = buildings.find((x) => x.id === u.buildingId);
      if (!b) continue;
      const latest = b.units.find((x) => x.id === u.id) ?? u;
      pairs.push({ unit: latest, building: b });
    }
    return pairs;
  }, [isBuildingMode, props, buildings]);

  // Asset URLs must be absolute so they also resolve inside the print window
  // (which opens as about:blank, where a leading-slash path would not load).
  const [origin] = useState(() =>
    typeof window !== "undefined" ? window.location.origin : "",
  );
  const logoUrl = `${origin}/quay1-logo.png`;
  // Broker photo is ALWAYS the placeholder, never a real broker photo.
  const brokerPhotoUrl = `${origin}/broker-placeholder.svg`;

  const [showBroker, setShowBroker] = useState<boolean>(user?.showBrokerBlock ?? false);

  const brokerBlock: BrochureBrokerBlock | null =
    showBroker && user
      ? {
          name: user.name,
          photoUrl: brokerPhotoUrl,
          contact: user.brochureContact ?? user.email,
        }
      : null;

  /* ---- assemble the model ---- */
  const model: BrochureModel = useMemo(() => {
    if (isBuildingMode && building) {
      const chosen: BrochurePhoto[] = building.photos
        .filter((p) => p.showOnBrochure)
        .map((p) => ({ url: p.url, name: p.name }));

      // Internal unit fields toggled on, gathered across units. Prefix with the
      // unit number when the building has more than one unit, so it stays clear.
      const multi = building.units.length > 1;
      const internal: BrochureFact[] = building.units.flatMap((u) =>
        unitInternalFacts(u, fieldVisibilityFor(fieldVisibility, u.id), multi ? `Unit ${u.unitNo}` : ""),
      );

      const page: BrochurePage = {
        title: building.name,
        subtitle: location(building),
        statusLabel: STATUS_LABEL[building.status as UnitStatus] ?? null,
        description: building.description ?? null,
        facts: [...buildingFacts(building), ...internal],
        photos: chosen,
        units: building.units.map(unitRow),
      };
      return { logoUrl, pages: [page], broker: brokerBlock };
    }

    // Combined units mode: one page per unit, capped at MAX_UNIT_PAGES.
    const capped = unitPairs.slice(0, MAX_UNIT_PAGES);
    const pages: BrochurePage[] = capped.map(({ unit, building: b }) => {
      const vis = fieldVisibilityFor(fieldVisibility, unit.id);
      // Prefer photos tagged to this unit; fall back to the building's chosen photos.
      const unitPhotos = b.photos.filter((p) => p.showOnBrochure && p.unitId === unit.id);
      const fallback = b.photos.filter((p) => p.showOnBrochure && !p.unitId);
      const chosen = (unitPhotos.length > 0 ? unitPhotos : fallback).map((p) => ({
        url: p.url,
        name: p.name,
      }));

      const facts: BrochureFact[] = [
        { label: "Unit size", value: sqm(unit.sizeSqm) },
        { label: "Price", value: unitPrice(unit) },
        ...buildingFacts(b),
        ...unitInternalFacts(unit, vis),
      ];

      return {
        title: b.name,
        subtitle: `Unit ${unit.unitNo}, ${location(b)}`,
        statusLabel: STATUS_LABEL[unit.status],
        description: unit.description ?? b.description ?? null,
        facts,
        photos: chosen,
      };
    });

    const truncatedNote =
      unitPairs.length > MAX_UNIT_PAGES
        ? `Showing the first ${MAX_UNIT_PAGES} of ${unitPairs.length} units.`
        : null;

    return { logoUrl, pages, broker: brokerBlock, truncatedNote };
  }, [isBuildingMode, building, unitPairs, fieldVisibility, logoUrl, brokerBlock]);

  const bodyHtml = useMemo(() => renderBrochureBody(model), [model]);
  const docTitle = isBuildingMode && building ? building.name : "Quay 1 Commercial units";

  /* ---- live preview scaling (fit the A4 sheet to the panel width) ---- */
  const scaleWrapRef = useRef<HTMLDivElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(1);
  const [sheetHeight, setSheetHeight] = useState(0);

  useEffect(() => {
    const wrap = scaleWrapRef.current;
    const sheet = sheetRef.current;
    if (!wrap || !sheet) return;
    const update = () => {
      const avail = wrap.clientWidth;
      const s = Math.min(1, avail / A4_WIDTH_PX);
      setScale(s);
      setSheetHeight(sheet.scrollHeight * s);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(wrap);
    const mo = new MutationObserver(update);
    mo.observe(sheet, { childList: true, subtree: true, attributes: true });
    return () => {
      ro.disconnect();
      mo.disconnect();
    };
  }, [bodyHtml]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  /* ---- actions ---- */
  function printPdf() {
    const win = window.open("", "_blank");
    if (!win) {
      alert("Please allow pop-ups to download the PDF.");
      return;
    }
    win.document.open();
    win.document.write(renderBrochureDocument(model, docTitle));
    win.document.close();
  }

  async function shareWhatsapp() {
    const msg = buildWhatsappMessage(model);
    // A true file share needs a generated PDF Blob; we print client-side instead,
    // so where the Web Share API is available (mostly mobile) we share the text
    // summary, and everywhere else we open wa.me with a pre-filled, editable
    // message. The broker picks the number and presses send. Nothing auto-sends.
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title: docTitle, text: msg });
        return;
      } catch {
        /* cancelled or unsupported, fall through to wa.me */
      }
    }
    window.open(whatsappUrl(msg), "_blank");
  }

  function emailDraft() {
    window.location.href = mailtoUrl(buildEmailDraft(model));
  }

  /* ---- builder-only derived state ---- */
  const selectedCount = building ? building.photos.filter((p) => p.showOnBrochure).length : 0;

  return (
    <div className="fixed inset-0 z-[7100] flex flex-col bg-black/60">
      {/* Header band, on brand */}
      <div className="flex h-[58px] flex-none items-center gap-4 border-b-[3px] border-quay-yellow bg-quay-blue px-5 text-white">
        <div className="min-w-0">
          <div className="truncate text-base font-bold uppercase tracking-tight">
            Brochure
          </div>
          <div className="truncate text-xs text-quay-light-blue">{docTitle}</div>
        </div>
        <div className="flex-1" />
        <button
          onClick={onClose}
          aria-label="Close brochure"
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-xl leading-none hover:bg-white/25"
        >
          &times;
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* LEFT panel: builder controls */}
        <div className="flex w-full flex-none flex-col gap-4 overflow-y-auto border-b border-line bg-surface p-5 lg:w-[380px] lg:border-b-0 lg:border-r">
          {isBuildingMode && building ? (
            <>
              {/* Photo picker */}
              <section>
                <h3 className="h-title text-sm">Photos on the brochure</h3>
                <p className="mt-1 text-xs text-muted">
                  Tick the ones to include. 4 to 6 work best.
                </p>
                {building.photos.length === 0 ? (
                  <div className="mt-2 rounded-lg border border-dashed border-line p-4 text-center text-xs text-muted">
                    No photos yet. Use &quot;Add photos&quot; first.
                  </div>
                ) : (
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {building.photos.map((p) => (
                      <label
                        key={p.id}
                        className={`relative block aspect-[4/3] cursor-pointer overflow-hidden rounded-lg border-2 ${
                          p.showOnBrochure ? "border-quay-blue" : "border-line"
                        }`}
                        title={p.name}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={p.url}
                          alt={p.name}
                          className="absolute inset-0 h-full w-full object-cover"
                        />
                        <input
                          type="checkbox"
                          className="absolute left-1 top-1 h-4 w-4"
                          checked={p.showOnBrochure}
                          onChange={(e) =>
                            setPhotoOnBrochure(building.id, p.id, e.target.checked)
                          }
                        />
                      </label>
                    ))}
                  </div>
                )}
                {selectedCount > RECOMMENDED_PHOTOS && (
                  <p className="mt-2 text-xs font-semibold text-quay-red">
                    {selectedCount} selected. More than {RECOMMENDED_PHOTOS} may crowd the
                    brochure.
                  </p>
                )}
              </section>

              {/* Description (the renamed "Headline note", item 8) */}
              <section>
                <h3 className="h-title text-sm">Description</h3>
                <textarea
                  className="mt-1 min-h-[90px] w-full resize-y rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink focus:border-quay-blue focus:outline-none"
                  placeholder="A short description for the brochure."
                  value={building.description ?? ""}
                  onChange={(e) => updateBuilding(building.id, { description: e.target.value })}
                />
              </section>
            </>
          ) : (
            <section>
              <h3 className="h-title text-sm">Units in this brochure</h3>
              <p className="mt-1 text-xs text-muted">
                One page per unit, up to {MAX_UNIT_PAGES}.
              </p>
              <div className="mt-2 space-y-1.5">
                {unitPairs.slice(0, MAX_UNIT_PAGES).map(({ unit, building: b }) => (
                  <div key={unit.id} className="card p-2 text-xs">
                    <div className="font-semibold text-ink">
                      {b.name} &middot; Unit {unit.unitNo}
                    </div>
                    <div className="text-muted">
                      {unit.unitType} &middot; {sqm(unit.sizeSqm)} &middot; {unitPrice(unit)}
                    </div>
                  </div>
                ))}
                {unitPairs.length === 0 && (
                  <div className="text-xs text-muted">No units selected.</div>
                )}
              </div>
              {unitPairs.length > MAX_UNIT_PAGES && (
                <p className="mt-2 text-xs font-semibold text-quay-red">
                  Showing the first {MAX_UNIT_PAGES} of {unitPairs.length} units.
                </p>
              )}
            </section>
          )}

          {/* Broker block (per broker) */}
          <section>
            <label className="flex items-center gap-2 text-sm font-medium text-ink">
              <input
                type="checkbox"
                className="h-4 w-4"
                checked={showBroker}
                onChange={(e) => setShowBroker(e.target.checked)}
              />
              Show broker block
            </label>
            <p className="mt-1 text-xs text-muted">
              Adds your name and contact to the footer with a placeholder photo.
            </p>
          </section>

          {/* Actions */}
          <section className="mt-auto space-y-2 border-t border-line pt-4">
            <button onClick={printPdf} className="btn btn-primary w-full !py-2 !text-sm">
              Download / Print PDF
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={shareWhatsapp} className="btn btn-yellow !py-2 !text-xs">
                Share (WhatsApp)
              </button>
              <button onClick={emailDraft} className="btn btn-ghost !py-2 !text-xs">
                Email
              </button>
            </div>
            <p className="text-[11px] leading-snug text-muted">
              You attach the PDF and press send. Nothing sends automatically.
            </p>
            <p className="text-[11px] leading-snug text-muted">
              A signed expiring share link needs the live Supabase storage (not a public
              bucket URL), so it is not available in this demo.
            </p>
          </section>
        </div>

        {/* RIGHT: live A4 preview */}
        <div className="min-h-0 flex-1 overflow-y-auto bg-[#e9edf3] p-5">
          <style dangerouslySetInnerHTML={{ __html: brochureCss() }} />
          <div ref={scaleWrapRef} className="w-full" style={{ height: sheetHeight }}>
            <div
              ref={sheetRef}
              style={{
                width: A4_WIDTH_PX,
                transform: `scale(${scale})`,
                transformOrigin: "top left",
              }}
              dangerouslySetInnerHTML={{ __html: bodyHtml }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
