"use client";

import { useEffect, useMemo, useState } from "react";
import { useData, useAuth } from "@/components/providers";
import { useStore } from "@/components/store";
import { planUpload } from "@/lib/drive";
import { buildMergeData, generateOfferDocx, type OfferFields } from "@/lib/offer";
import type { Building } from "@/lib/types";

/**
 * Offer to lease modal (item 20).
 *
 * The broker picks a property from an address dropdown (defaulting to the one
 * they opened), picks a unit, and fills the deal fields. "Generate Word document"
 * fills a PLACEHOLDER Word template with facts and those deal fields and downloads
 * a .docx the broker edits in Word before sending. No legal wording is generated.
 * After generating, the Drive plan is shown: while DRIVE_WRITE_ENABLED=0 it is a
 * DRY RUN describing what would be uploaded.
 */

const inputCls =
  "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink focus:border-quay-blue focus:outline-none";
const labelCls = "text-[11px] font-semibold uppercase tracking-wide text-muted";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className={labelCls}>{label}</span>
      <span className="mt-1 block">{children}</span>
    </label>
  );
}

const EMPTY_FIELDS: Omit<OfferFields, "unitId"> = {
  tenantName: "",
  offerRentalPerSqm: "",
  leaseTermMonths: "",
  leaseStart: "",
  escalationPct: "",
  deposit: "",
  specialConditions: "",
};

export function OfferToLease({
  building,
  onClose,
}: {
  building: Building;
  onClose: () => void;
}) {
  const data = useData();
  const { user } = useAuth();
  const { buildings } = useStore();

  // Address dropdown: all buildings, defaulting to the one the broker opened.
  const [buildingId, setBuildingId] = useState(building.id);
  const selected = buildings.find((b) => b.id === buildingId) ?? building;

  const [unitId, setUnitId] = useState<string>(() => selected.units[0]?.id ?? "");
  const [fields, setFields] = useState<Omit<OfferFields, "unitId">>(EMPTY_FIELDS);

  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [driveAction, setDriveAction] = useState<string | null>(null);

  // Keep the unit selection valid when the property changes.
  useEffect(() => {
    setUnitId((prev) =>
      selected.units.some((u) => u.id === prev) ? prev : selected.units[0]?.id ?? "",
    );
    setDriveAction(null);
  }, [selected]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const unit = selected.units.find((u) => u.id === unitId) ?? null;

  // Buildings sorted by address for the dropdown (the item 20 flow).
  const addressOptions = useMemo(
    () => [...buildings].sort((a, b) => a.address.localeCompare(b.address)),
    [buildings],
  );

  async function generate() {
    setError(null);
    setGenerating(true);
    try {
      const preparedDate = new Date().toISOString().slice(0, 10);
      const mergeData = buildMergeData(
        selected,
        { unitId, ...fields },
        data.owners,
        user,
        preparedDate,
      );
      const blob = await generateOfferDocx(mergeData);

      const unitLabel = unit ? `Unit ${unit.unitNo}` : "Unit";
      const fileName = `Offer to lease, ${selected.name}, ${unitLabel}.docx`;

      const { saveAs } = await import("file-saver");
      saveAs(blob, fileName);

      // Show the Drive plan. Inert while DRIVE_WRITE_ENABLED=0 (a DRY RUN line).
      const plan = planUpload(selected, fileName, "Offer to lease");
      setDriveAction(plan.action);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not generate the document.");
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[7200] flex flex-col bg-black/60">
      {/* Header band, on brand */}
      <div className="flex h-[58px] flex-none items-center gap-4 border-b-[3px] border-quay-yellow bg-quay-blue px-5 text-white">
        <div className="min-w-0">
          <div className="truncate text-base font-bold uppercase tracking-tight">
            Offer to lease
          </div>
          <div className="truncate text-xs text-quay-light-blue">{selected.name}</div>
        </div>
        <div className="flex-1" />
        <button
          onClick={onClose}
          aria-label="Close offer to lease"
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-xl leading-none hover:bg-white/25"
        >
          &times;
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto bg-[#e9edf3] p-5">
        <div className="mx-auto max-w-2xl space-y-5">
          {/* Placeholder-template notice */}
          <div className="card border-quay-yellow/60 bg-quay-yellow/10 p-4 text-sm text-ink">
            <p className="font-semibold uppercase tracking-tight text-quay-blue">
              Placeholder template
            </p>
            <p className="mt-1 text-xs leading-snug text-muted">
              This fills a placeholder Word template until the brokers upload the real
              Quay 1 and landlord-specific templates. It fills facts and your deal fields
              only. It never writes legal wording. You download a .docx and edit the
              wording in Word before sending.
            </p>
          </div>

          {/* Property and unit */}
          <section className="card space-y-3 p-4">
            <h3 className="h-title text-sm">Property and unit</h3>
            <Field label="Property (by address)">
              <select
                className={inputCls}
                value={buildingId}
                onChange={(e) => setBuildingId(e.target.value)}
              >
                {addressOptions.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.address} - {b.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Unit">
              <select
                className={inputCls}
                value={unitId}
                onChange={(e) => setUnitId(e.target.value)}
              >
                {selected.units.length === 0 && <option value="">No units captured</option>}
                {selected.units.map((u) => (
                  <option key={u.id} value={u.id}>
                    Unit {u.unitNo} &middot; {u.unitType} &middot; {u.sizeSqm} m2
                  </option>
                ))}
              </select>
            </Field>
          </section>

          {/* Deal fields */}
          <section className="card space-y-3 p-4">
            <h3 className="h-title text-sm">Deal</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Tenant name">
                <input
                  className={inputCls}
                  value={fields.tenantName}
                  onChange={(e) => setFields({ ...fields, tenantName: e.target.value })}
                />
              </Field>
              <Field label="Offer rental (R per m2)">
                <input
                  className={inputCls}
                  inputMode="numeric"
                  value={fields.offerRentalPerSqm}
                  onChange={(e) => setFields({ ...fields, offerRentalPerSqm: e.target.value })}
                />
              </Field>
              <Field label="Lease term (months)">
                <input
                  className={inputCls}
                  inputMode="numeric"
                  value={fields.leaseTermMonths}
                  onChange={(e) => setFields({ ...fields, leaseTermMonths: e.target.value })}
                />
              </Field>
              <Field label="Lease start">
                <input
                  type="date"
                  className={inputCls}
                  value={fields.leaseStart}
                  onChange={(e) => setFields({ ...fields, leaseStart: e.target.value })}
                />
              </Field>
              <Field label="Escalation (%)">
                <input
                  className={inputCls}
                  inputMode="numeric"
                  value={fields.escalationPct}
                  onChange={(e) => setFields({ ...fields, escalationPct: e.target.value })}
                />
              </Field>
              <Field label="Deposit (R)">
                <input
                  className={inputCls}
                  inputMode="numeric"
                  value={fields.deposit}
                  onChange={(e) => setFields({ ...fields, deposit: e.target.value })}
                />
              </Field>
            </div>
            <Field label="Special conditions">
              <textarea
                className={inputCls + " min-h-[90px] resize-y"}
                placeholder="Free text. Add any special conditions here."
                value={fields.specialConditions}
                onChange={(e) => setFields({ ...fields, specialConditions: e.target.value })}
              />
            </Field>
            <p className="text-[11px] leading-snug text-muted">
              Wording is yours to edit in Word after download. This fills facts only.
            </p>
          </section>

          {/* Actions */}
          <section className="card space-y-3 p-4">
            <button
              onClick={generate}
              disabled={generating || !unitId}
              className="btn btn-primary w-full !py-2 !text-sm disabled:opacity-50"
            >
              {generating ? "Generating..." : "Generate Word document"}
            </button>
            {error && <p className="text-xs font-semibold text-quay-red">{error}</p>}
            {driveAction && (
              <div className="rounded-lg border border-line bg-surface-2 p-3 text-xs text-ink">
                <p className="font-mono leading-snug">{driveAction}</p>
                <p className="mt-2 text-muted">
                  Saved to the property&apos;s Drive folder when Drive is enabled. Shows on
                  the property and the Pipeline card.
                </p>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
