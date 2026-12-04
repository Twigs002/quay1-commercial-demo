"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useData } from "@/components/providers";
import { useStore } from "@/components/store";
import type { Building, Deal, DealStage, Owner, Unit } from "@/lib/types";

/* Money in ZAR, brand shorthand: "R 12.4m", "R 850k". */
function money(n: number): string {
  if (n >= 1_000_000) return `R ${(n / 1_000_000).toFixed(1)}m`;
  if (n >= 1_000) return `R ${Math.round(n / 1_000)}k`;
  return `R ${Math.round(n)}`;
}

/* Full ZAR value, for the detail pop-up: "R 12,400,000". */
function moneyFull(n: number): string {
  return `R ${Math.round(n).toLocaleString("en-ZA")}`;
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

const STAGES: DealStage[] = ["lead", "viewing", "offer", "signed"];
const STAGE_LABEL: Record<DealStage, string> = {
  lead: "Lead",
  viewing: "Viewing",
  offer: "Offer",
  signed: "Signed",
};
const NEXT_STAGE: Record<DealStage, DealStage | null> = {
  lead: "viewing",
  viewing: "offer",
  offer: "signed",
  signed: null,
};
const ADVANCE_LABEL: Record<DealStage, string | null> = {
  lead: "To viewing",
  viewing: "To offer",
  offer: "To signed",
  signed: null,
};
// 3px top accent per column.
const STAGE_ACCENT: Record<DealStage, string> = {
  lead: "bg-muted",
  viewing: "bg-quay-blue",
  offer: "bg-quay-yellow",
  signed: "bg-quay-green",
};

const BUILDING_STATUS_LABEL: Record<Building["status"], string> = {
  available: "Available",
  let: "Let",
  for_sale: "For sale",
};
const BUILDING_STATUS_PILL: Record<Building["status"], string> = {
  available: "pill pill-available",
  let: "pill pill-let",
  for_sale: "pill pill-for_sale",
};

// Expected document types, shown greyed-out until the Documents feature ships.
const EXPECTED_DOCS = [
  "Offer to lease",
  "Lease agreement",
  "Landlord ID",
  "FICA",
];

export default function PipelinePage() {
  const data = useData();
  const { buildings } = useStore();
  const weights = data.meta.stageWeights;

  const [deals, setDeals] = useState<Deal[]>(data.deals);
  const [broker, setBroker] = useState<string>("all");
  // id of the deal whose property pop-up is open, null when closed
  const [openDealId, setOpenDealId] = useState<string | null>(null);

  const brokers = useMemo(
    () => Array.from(new Set(data.deals.map((d) => d.broker))),
    [data.deals],
  );

  const buildingName = (id: string) =>
    buildings.find((b) => b.id === id)?.name ?? "Unknown building";
  const buildingSuburb = (id: string) =>
    buildings.find((b) => b.id === id)?.suburb ?? "";

  const openDeal = useMemo(
    () => deals.find((d) => d.id === openDealId) ?? null,
    [deals, openDealId],
  );

  const visible = useMemo(
    () => (broker === "all" ? deals : deals.filter((d) => d.broker === broker)),
    [deals, broker],
  );

  const openValue = visible
    .filter((d) => d.stage !== "signed")
    .reduce((s, d) => s + d.value, 0);
  const weightedValue = visible.reduce(
    (s, d) => s + d.value * weights[d.stage],
    0,
  );
  const signedValue = visible
    .filter((d) => d.stage === "signed")
    .reduce((s, d) => s + d.value, 0);

  function advance(id: string) {
    setDeals((prev) =>
      prev.map((d) => {
        const next = NEXT_STAGE[d.stage];
        return d.id === id && next ? { ...d, stage: next } : d;
      }),
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-muted">
            Deals
          </p>
          <h1 className="h-title text-3xl md:text-4xl">Pipeline</h1>
        </div>
        <div className="flex flex-wrap gap-6">
          <Stat label="Open value" value={money(openValue)} />
          <Stat label="Weighted" value={money(weightedValue)} />
          <Stat label="Signed" value={money(signedValue)} />
        </div>
      </header>

      {/* Broker filter */}
      <div className="flex flex-wrap gap-2">
        <BrokerPill
          label="All brokers"
          active={broker === "all"}
          onClick={() => setBroker("all")}
        />
        {brokers.map((b) => (
          <BrokerPill
            key={b}
            label={b}
            active={broker === b}
            onClick={() => setBroker(b)}
          />
        ))}
      </div>

      {/* Board */}
      <div className="flex gap-4 overflow-x-auto pb-2 md:grid md:grid-cols-4 md:overflow-visible">
        {STAGES.map((stage) => {
          const column = visible.filter((d) => d.stage === stage);
          const total = column.reduce((s, d) => s + d.value, 0);
          return (
            <section
              key={stage}
              className="w-72 shrink-0 md:w-auto md:shrink"
            >
              <div className={`h-[3px] rounded-full ${STAGE_ACCENT[stage]}`} />
              <div className="mb-3 mt-3">
                <div className="flex items-baseline justify-between">
                  <h2 className="text-sm font-bold uppercase tracking-wide text-quay-navy">
                    {STAGE_LABEL[stage]}
                  </h2>
                  <span className="text-xs font-semibold text-muted">
                    {Math.round(weights[stage] * 100)}% weighted
                  </span>
                </div>
                <p className="mt-1 text-xl font-bold text-ink">
                  {money(total)}
                </p>
                <p className="text-xs text-muted">{column.length} deals</p>
              </div>
              <div className="space-y-3">
                {column.map((d) => (
                  <article
                    key={d.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setOpenDealId(d.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setOpenDealId(d.id);
                      }
                    }}
                    className="card cursor-pointer p-4 text-left outline-none transition hover:shadow-md focus:ring-2 focus:ring-quay-blue"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-ink">
                          {buildingName(d.buildingId)}
                        </p>
                        <p className="text-xs text-muted">
                          {buildingSuburb(d.buildingId)}
                        </p>
                      </div>
                      <span
                        className={
                          d.type === "sale"
                            ? "pill pill-for_sale"
                            : "pill pill-available"
                        }
                      >
                        {d.type === "sale" ? "Sale" : "Lease"}
                      </span>
                    </div>
                    <p className="mt-3 text-2xl font-bold text-ink">
                      {money(d.value)}
                    </p>
                    <div className="mt-4 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-quay-light-blue text-xs font-bold text-quay-navy">
                          {d.broker.charAt(0)}
                        </span>
                        <span className="text-xs text-muted">
                          {d.broker}, {fmtDate(d.date)}
                        </span>
                      </div>
                      {ADVANCE_LABEL[stage] && (
                        <button
                          type="button"
                          className="btn btn-ghost px-3 py-1 text-xs"
                          onClick={(e) => {
                            e.stopPropagation();
                            advance(d.id);
                          }}
                        >
                          {ADVANCE_LABEL[stage]}
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </section>
          );
        })}
      </div>

      {openDeal && (
        <DealModal
          deal={openDeal}
          building={buildings.find((b) => b.id === openDeal.buildingId) ?? null}
          owners={data.owners}
          onClose={() => setOpenDealId(null)}
        />
      )}
    </div>
  );
}

function DealModal({
  deal,
  building,
  owners,
  onClose,
}: {
  deal: Deal;
  building: Building | null;
  owners: Owner[];
  onClose: () => void;
}) {
  // Close on Escape.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const dealOwners = building
    ? owners.filter((o) => building.ownerIds.includes(o.id))
    : [];
  const unit: Unit | null =
    building && deal.unitId
      ? building.units.find((u) => u.id === deal.unitId) ?? null
      : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-quay-navy/50 p-4 backdrop-blur-sm sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Deal property detail"
      onClick={onClose}
    >
      <div
        className="card my-auto w-full max-w-2xl p-0"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-line p-5 sm:p-6">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-widest text-muted">
              Property
            </p>
            <h2 className="h-title text-2xl sm:text-3xl">
              {building ? building.name : "Unknown building"}
            </h2>
            {building && (
              <p className="mt-1 text-sm text-muted">
                {building.address}
                {building.suburb ? `, ${building.suburb}` : ""}
              </p>
            )}
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="shrink-0 rounded-full border border-line px-3 py-1 text-lg font-bold leading-none text-muted transition hover:bg-surface-2 hover:text-ink"
          >
            &times;
          </button>
        </div>

        <div className="space-y-6 p-5 sm:p-6">
          {building && (
            <div>
              <span className={BUILDING_STATUS_PILL[building.status]}>
                {BUILDING_STATUS_LABEL[building.status]}
              </span>
            </div>
          )}

          {/* Deal */}
          <section>
            <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-quay-navy">
              Deal
            </h3>
            <div className="flex flex-wrap items-center gap-3">
              <span
                className={
                  deal.type === "sale"
                    ? "pill pill-for_sale"
                    : "pill pill-available"
                }
              >
                {deal.type === "sale" ? "Sale" : "Lease"}
              </span>
              <span className="text-2xl font-bold text-ink">
                {moneyFull(deal.value)}
              </span>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Field label="Stage" value={STAGE_LABEL[deal.stage]} />
              <Field label="Broker" value={deal.broker} />
              <Field label="Date" value={fmtDate(deal.date)} />
            </dl>
          </section>

          {/* Owners */}
          <section>
            <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-quay-navy">
              {dealOwners.length > 1 ? "Owners" : "Owner"}
            </h3>
            {dealOwners.length > 0 ? (
              <ul className="space-y-2">
                {dealOwners.map((o) => (
                  <li
                    key={o.id}
                    className="rounded-lg border border-line bg-surface-2 px-4 py-3"
                  >
                    <p className="font-semibold text-ink">{o.companyName}</p>
                    {o.contact && (
                      <p className="text-xs text-muted">{o.contact}</p>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">No owner on record.</p>
            )}
          </section>

          {/* Unit */}
          {unit && (
            <section>
              <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-quay-navy">
                Unit {unit.unitNo}
              </h3>
              <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                <Field label="Type" value={unit.unitType} />
                <Field
                  label="Size"
                  value={`${unit.sizeSqm.toLocaleString("en-ZA")} m2`}
                />
                {deal.type === "sale" ? (
                  <Field
                    label="Sale price"
                    value={
                      unit.salePrice != null ? moneyFull(unit.salePrice) : "-"
                    }
                  />
                ) : (
                  <Field
                    label="Gross rental"
                    value={
                      unit.grossRentalPerSqm != null
                        ? `${moneyFull(unit.grossRentalPerSqm)} / m2`
                        : "-"
                    }
                  />
                )}
              </dl>
            </section>
          )}

          {/* Documents (Priority 3, behind a guard flag, not built yet) */}
          <section>
            <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-quay-navy">
              Documents
            </h3>
            <div className="rounded-lg border border-dashed border-line bg-surface-2 p-4">
              <p className="text-sm text-muted">
                Document storage is set up in a later step. Offer to lease, lease
                agreement and landlord documents will appear here.
              </p>
              <ul className="mt-3 space-y-2">
                {EXPECTED_DOCS.map((doc) => (
                  <li
                    key={doc}
                    className="flex items-center gap-2 rounded-md border border-line bg-surface px-3 py-2 text-sm text-muted/60"
                  >
                    <span
                      aria-hidden
                      className="h-2 w-2 shrink-0 rounded-full bg-muted/40"
                    />
                    {doc}
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </div>

        {/* Footer actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line p-5 sm:p-6">
          <Link
            href={building ? `/map?building=${building.id}` : "/map"}
            className="btn btn-primary"
          >
            Back to Map and stock
          </Link>
          <button type="button" onClick={onClose} className="btn btn-ghost">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
        {label}
      </dt>
      <dd className="mt-1 font-semibold text-ink">{value}</dd>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="text-right">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">
        {label}
      </p>
      <p className="text-xl font-bold text-quay-blue">{value}</p>
    </div>
  );
}

function BrokerPill({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        active
          ? "pill bg-quay-blue text-white"
          : "pill border border-quay-blue bg-transparent text-quay-blue"
      }
    >
      {label}
    </button>
  );
}
