"use client";

import { useData } from "@/components/providers";
import type { BuildingStatus } from "@/lib/types";

/* Money in millions, brand style "R 32.2m" (drops the decimal when whole). */
function moneyM(v: number): string {
  const m = v / 1_000_000;
  const n = Number.isInteger(m) ? String(m) : m.toFixed(1);
  return `R ${n}m`;
}

/* GLA style "33 824 m2" with a space as the thousands separator. */
function sqm(v: number): string {
  const grouped = String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${grouped} m2`;
}

const STATUS_LABEL: Record<BuildingStatus, string> = {
  available: "Available",
  let: "Let",
  for_sale: "For sale",
};
const STATUS_COLOR: Record<BuildingStatus, string> = {
  available: "bg-quay-blue",
  let: "bg-quay-red",
  for_sale: "bg-quay-yellow",
};

export default function ReportsPage() {
  const data = useData();
  const { meta, buildings, deals, users } = data;

  /* --- KPI inputs --- */
  const closed = meta.monthlyClosed;
  const last = closed[closed.length - 1];
  const prev = closed[closed.length - 2];
  const momPct = prev && prev.v > 0 ? ((last.v - prev.v) / prev.v) * 100 : 0;
  const signedCount = deals.filter((d) => d.stage === "signed").length;

  const sixMonthAvg =
    closed.reduce((s, c) => s + c.v, 0) / Math.max(closed.length, 1);

  const totalGla = buildings.reduce((s, b) => s + (b.gla ?? 0), 0);

  const availableBuildings = buildings.filter((b) => b.status === "available");
  const availabilityPct =
    buildings.length > 0
      ? Math.round((availableBuildings.length / buildings.length) * 100)
      : 0;

  /* --- Bar chart --- */
  const chartMax = Math.max(...closed.map((c) => c.v), meta.monthlyTarget) * 1.1;
  const targetFromBottom = (meta.monthlyTarget / chartMax) * 100;

  /* --- Broker leaderboard --- */
  const brokerTotals = new Map<string, { value: number; deals: number }>();
  for (const d of deals) {
    const row = brokerTotals.get(d.broker) ?? { value: 0, deals: 0 };
    row.value += d.value;
    row.deals += 1;
    brokerTotals.set(d.broker, row);
  }
  const grandTotal =
    [...brokerTotals.values()].reduce((s, r) => s + r.value, 0) || 1;
  const colorFor = (name: string) =>
    users.find((u) => u.name === name)?.color ?? "#3D5BA6";
  const leaderboard = [...brokerTotals.entries()]
    .map(([name, row]) => {
      const target = meta.brokerTargets[name] || row.value || 1;
      return {
        name,
        value: row.value,
        deals: row.deals,
        targetPct: Math.round((row.value / target) * 100),
        share: (row.value / grandTotal) * 100,
      };
    })
    .sort((a, b) => b.value - a.value);

  /* --- Book status --- */
  const statuses: BuildingStatus[] = ["available", "let", "for_sale"];
  const statusCounts = statuses.map((s) => ({
    status: s,
    count: buildings.filter((b) => b.status === s).length,
  }));
  const statusTotal = buildings.length || 1;

  /* --- GLA by suburb --- */
  const suburbGla = new Map<string, number>();
  for (const b of buildings) {
    suburbGla.set(b.suburb, (suburbGla.get(b.suburb) ?? 0) + (b.gla ?? 0));
  }
  const topSuburbs = [...suburbGla.entries()]
    .map(([suburb, gla]) => ({ suburb, gla }))
    .sort((a, b) => b.gla - a.gla)
    .slice(0, 7);
  const maxSuburbGla = Math.max(...topSuburbs.map((s) => s.gla), 1);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      {/* Header */}
      <header className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">
          Performance
        </p>
        <h1 className="h-title text-3xl md:text-4xl">Reports</h1>
      </header>

      {/* KPI tiles */}
      <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          label="November closed"
          value={moneyM(last.v)}
          caption={`+${momPct.toFixed(1)}% on October, ${signedCount} signed deals`}
        />
        <Kpi
          label="6-month average"
          value={moneyM(sixMonthAvg)}
          caption={`Against R${(meta.monthlyTarget / 1_000_000).toFixed(1)}m monthly target`}
        />
        <Kpi
          label="GLA on the book"
          value={sqm(totalGla)}
          caption={`${buildings.length} buildings tracked`}
        />
        <Kpi
          label="Availability"
          value={`${availabilityPct}%`}
          caption={`${availableBuildings.length} buildings with space`}
        />
      </section>

      {/* Chart + leaderboard */}
      <section className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Closed value by month */}
        <div className="card p-5">
          <h2 className="h-title mb-6 text-lg">Closed value by month</h2>
          <div className="relative pt-6">
            <div className="relative flex h-[200px] items-end gap-2">
              {/* Target line */}
              <div
                className="pointer-events-none absolute inset-x-0 z-10 border-t border-dashed border-quay-navy/50"
                style={{ bottom: `${targetFromBottom}%` }}
              >
                <span className="absolute -top-4 left-0 bg-surface px-1 text-[11px] font-semibold text-muted">
                  {moneyM(meta.monthlyTarget)} target
                </span>
              </div>
              {closed.map((c) => {
                const h = (c.v / chartMax) * 100;
                const hit = c.v >= meta.monthlyTarget;
                return (
                  <div
                    key={c.m}
                    className="flex h-full flex-1 flex-col items-center justify-end"
                  >
                    <div
                      className="relative flex w-full items-end justify-center"
                      style={{ height: `${h}%` }}
                    >
                      <span className="absolute -top-5 whitespace-nowrap text-[11px] font-semibold text-quay-navy">
                        {moneyM(c.v)}
                      </span>
                      <div
                        className={`w-8 rounded-t md:w-12 ${hit ? "bg-quay-yellow" : "bg-quay-blue"}`}
                        style={{ height: "100%" }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-2 flex gap-2">
              {closed.map((c) => (
                <div
                  key={c.m}
                  className="flex-1 text-center text-xs font-medium text-muted"
                >
                  {c.m}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Broker leaderboard */}
        <div className="card p-5">
          <h2 className="h-title mb-4 text-lg">Broker leaderboard, November</h2>
          <ol className="space-y-3">
            {leaderboard.map((b, i) => (
              <li key={b.name} className="flex items-center gap-3">
                <span className="w-4 shrink-0 text-sm font-bold text-muted">
                  {i + 1}
                </span>
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[13px] font-bold text-white"
                  style={{ background: colorFor(b.name) }}
                >
                  {b.name[0]}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-ink">
                      {b.name}
                    </span>
                    <span className="shrink-0 text-sm font-bold text-quay-navy">
                      {moneyM(b.value)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs text-muted">
                    <span>{b.targetPct}% of target</span>
                    <span>
                      {b.deals} {b.deals === 1 ? "deal" : "deals"}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
                    <div
                      className="h-full rounded-full bg-quay-blue"
                      style={{ width: `${b.share}%` }}
                    />
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Book status + GLA by suburb */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Book status */}
        <div className="card p-5">
          <h2 className="h-title mb-4 text-lg">Book status</h2>
          <div className="mb-4 flex h-4 w-full overflow-hidden rounded-full bg-surface-2">
            {statusCounts.map((s) =>
              s.count > 0 ? (
                <div
                  key={s.status}
                  className={STATUS_COLOR[s.status]}
                  style={{ width: `${(s.count / statusTotal) * 100}%` }}
                  title={`${STATUS_LABEL[s.status]}: ${s.count}`}
                />
              ) : null,
            )}
          </div>
          <ul className="space-y-2">
            {statusCounts.map((s) => (
              <li
                key={s.status}
                className="flex items-center gap-2 text-sm text-ink"
              >
                <span
                  className={`h-3 w-3 shrink-0 rounded-sm ${STATUS_COLOR[s.status]}`}
                />
                <span className="flex-1">{STATUS_LABEL[s.status]}</span>
                <span className="font-semibold text-quay-navy">{s.count}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* GLA by suburb */}
        <div className="card p-5">
          <h2 className="h-title mb-4 text-lg">GLA by suburb</h2>
          <ul className="space-y-3">
            {topSuburbs.map((s) => (
              <li key={s.suburb}>
                <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                  <span className="truncate font-medium text-ink">
                    {s.suburb}
                  </span>
                  <span className="shrink-0 text-xs font-semibold text-muted">
                    {sqm(s.gla)}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
                  <div
                    className="h-full rounded-full bg-quay-blue"
                    style={{ width: `${(s.gla / maxSuburbGla) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}

function Kpi({
  label,
  value,
  caption,
}: {
  label: string;
  value: string;
  caption: string;
}) {
  return (
    <div className="card p-5">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">
        {label}
      </p>
      <p className="mt-2 text-2xl font-bold text-quay-navy md:text-3xl">
        {value}
      </p>
      <p className="mt-1 text-xs text-muted">{caption}</p>
    </div>
  );
}
