"use client";

import { useMemo, useState } from "react";
import { useData } from "@/components/providers";
import type { Deal, DealStage } from "@/lib/types";

/* Money in ZAR, brand shorthand: "R 12.4m", "R 850k". */
function money(n: number): string {
  if (n >= 1_000_000) return `R ${(n / 1_000_000).toFixed(1)}m`;
  if (n >= 1_000) return `R ${Math.round(n / 1_000)}k`;
  return `R ${Math.round(n)}`;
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

export default function PipelinePage() {
  const data = useData();
  const weights = data.meta.stageWeights;

  const [deals, setDeals] = useState<Deal[]>(data.deals);
  const [broker, setBroker] = useState<string>("all");

  const brokers = useMemo(
    () => Array.from(new Set(data.deals.map((d) => d.broker))),
    [data.deals],
  );

  const buildingName = (id: string) =>
    data.buildings.find((b) => b.id === id)?.name ?? "Unknown building";
  const buildingSuburb = (id: string) =>
    data.buildings.find((b) => b.id === id)?.suburb ?? "";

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
                  <article key={d.id} className="card p-4">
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
                          onClick={() => advance(d.id)}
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
