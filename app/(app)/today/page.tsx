"use client";

import { useState } from "react";
import Link from "next/link";
import { useData, useAuth } from "@/components/providers";
import type { Building, Note, Unit } from "@/lib/types";

/* -------- formatting helpers (ZAR, no em or en dashes anywhere) -------- */

function zar(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `R ${(n / 1_000_000).toFixed(1)}m`;
  if (abs >= 1_000) return `R ${Math.round(n / 1_000)}k`;
  return `R ${Math.round(n)}`;
}

function targetLabel(n: number): string {
  return `R${(n / 1_000_000).toFixed(1)}m`;
}

function int(n: number): string {
  return n.toLocaleString("en-US");
}

function addMonths(d: Date, n: number): Date {
  const r = new Date(d);
  r.setMonth(r.getMonth() + n);
  return r;
}

function monthsUntil(from: Date, to: Date): number {
  return Math.round((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24 * 30.44));
}

/* -------- live tenant briefs (demo sample, fit counted against stock) -------- */

interface Brief {
  tenant: string;
  sizeMin: number;
  sizeMax: number;
  amps?: number;
}

const BRIEFS: Brief[] = [
  { tenant: "Northwind Logistics", sizeMin: 1000, sizeMax: 4000, amps: 100 },
  { tenant: "Atlas Cold Storage", sizeMin: 200, sizeMax: 900, amps: 60 },
  { tenant: "Vantage Packaging", sizeMin: 150, sizeMax: 800 },
];

const CALLBACK_RE =
  /revisit|follow up|follow-up|call back|chase|rates|clearance|confirm|viewing|mandate|downsize|relocate|testing the market|circle back/i;

export default function TodayPage() {
  const data = useData();
  const { user } = useAuth();

  // Local dismissals for owner call-backs (demo only, not persisted).
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());

  const today = new Date(data.meta.today);
  const firstName = user?.name?.split(" ")[0] ?? "there";

  const longDate = today.toLocaleDateString("en-ZA", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  /* -------- derived facts -------- */

  const rentPa = (u: Unit): number => (u.grossRentalPerSqm ?? 0) * u.sizeSqm * 12;

  const tenantName = (id?: string | null): string =>
    data.tenants.find((t) => t.id === id)?.name ?? "Tenant";

  const ownerCompany = (b: Building): string =>
    data.owners.find((o) => o.id === b.ownerIds[0])?.companyName ?? "Owner";

  // Flat list of let units that carry a lease, with their building.
  const lets = data.buildings.flatMap((b) =>
    b.units
      .filter((u): u is Unit & { lease: NonNullable<Unit["lease"]> } => u.status === "let" && !!u.lease?.expiry)
      .map((u) => ({ b, u })),
  );

  const in6 = addMonths(today, 6).getTime();
  const in12 = addMonths(today, 12).getTime();
  const nowMs = today.getTime();

  const expiringSoon = lets.filter(({ u }) => {
    const e = new Date(u.lease.expiry).getTime();
    return e >= nowMs && e <= in6;
  });

  const expiring12 = lets.filter(({ u }) => {
    const e = new Date(u.lease.expiry).getTime();
    return e >= nowMs && e <= in12;
  });

  const rentExpiring12 = expiring12.reduce((sum, { u }) => sum + rentPa(u), 0);

  // Deals.
  const signed = data.deals.filter((d) => d.stage === "signed");
  const offers = data.deals.filter((d) => d.stage === "offer");
  const open = data.deals.filter((d) => d.stage !== "signed");

  const signedValue = signed.reduce((s, d) => s + d.value, 0);
  const offerValue = offers.reduce((s, d) => s + d.value, 0);
  const weighted = open.reduce((s, d) => s + d.value * (data.meta.stageWeights[d.stage] ?? 0), 0);

  const target = data.meta.monthlyTarget;
  const signedPct = target > 0 ? Math.round((signedValue / target) * 100) : 0;

  // Brief fit against all available / for sale stock.
  const allUnits = data.buildings.flatMap((b) => b.units);
  const fitCount = (brief: Brief): number =>
    allUnits.filter(
      (u) =>
        (u.status === "available" || u.status === "for_sale") &&
        u.sizeSqm >= brief.sizeMin &&
        u.sizeSqm <= brief.sizeMax &&
        (brief.amps == null || (u.amps ?? 0) >= brief.amps),
    ).length;
  const briefsWithStock = BRIEFS.filter((b) => fitCount(b) > 0).length;

  // Owner call-backs from building notes.
  const callbacks = data.buildings.flatMap((b) =>
    b.notes.filter((n) => CALLBACK_RE.test(n.text)).map((n) => ({ b, n })),
  );
  const openCallbacks = callbacks.filter(({ n }) => !dismissed.has(n.id));

  const topExpiries = [...expiring12]
    .sort((a, bb) => new Date(a.u.lease.expiry).getTime() - new Date(bb.u.lease.expiry).getTime())
    .slice(0, 5);

  const dismiss = (note: Note) =>
    setDismissed((prev) => {
      const next = new Set(prev);
      next.add(note.id);
      return next;
    });

  const noteDate = (iso: string): string =>
    new Date(iso).toLocaleDateString("en-ZA", { day: "numeric", month: "short", year: "numeric" });

  return (
    <div className="space-y-8">
      {/* -------- header -------- */}
      <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-muted">{longDate}</p>
          <h1 className="h-title mt-2 text-4xl font-extrabold text-quay-navy sm:text-5xl">
            Good morning, {firstName}.
          </h1>
          <p className="mt-3 max-w-2xl text-sm text-muted">
            {int(expiringSoon.length)} leases end within six months, {int(openCallbacks.length)} owner
            call-backs are due, and {int(briefsWithStock)} live briefs have stock that fits.
          </p>
        </div>
        <div className="flex shrink-0 gap-3">
          <Link href="/tasks" className="btn btn-ghost">
            Open tasks
          </Link>
          <Link href="/map" className="btn btn-yellow">
            New tenant brief
          </Link>
        </div>
      </header>

      {/* -------- KPI tiles -------- */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-5">
          <p className="text-3xl font-bold text-quay-navy">{zar(signedValue)}</p>
          <p className="mt-1 text-xs font-bold uppercase tracking-wide text-muted">December signed</p>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-line">
            <div
              className="h-full rounded-full bg-quay-blue"
              style={{ width: `${Math.min(100, Math.max(0, signedPct))}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-muted">
            {signedPct}% of {targetLabel(target)} target
          </p>
        </div>

        <div className="card p-5">
          <p className="text-3xl font-bold text-quay-navy">{zar(offerValue)}</p>
          <p className="mt-1 text-xs font-bold uppercase tracking-wide text-muted">In offer</p>
          <p className="mt-3 text-xs text-muted">{int(offers.length)} deals awaiting signature</p>
        </div>

        <div className="card p-5">
          <p className="text-3xl font-bold text-quay-navy">{zar(weighted)}</p>
          <p className="mt-1 text-xs font-bold uppercase tracking-wide text-muted">Weighted pipeline</p>
          <p className="mt-3 text-xs text-muted">{int(open.length)} open deals, stage-weighted</p>
        </div>

        <div className="card p-5">
          <p className="text-3xl font-bold text-quay-navy">{zar(rentExpiring12)}</p>
          <p className="mt-1 text-xs font-bold uppercase tracking-wide text-muted">
            Rent expiring within 12 mo
          </p>
          <p className="mt-3 text-xs text-muted">
            {int(expiring12.length)} tenants to approach first
          </p>
        </div>
      </section>

      {/* -------- three column detail -------- */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* (A) Lease-expiry opportunities */}
        <div className="card p-5">
          <div className="flex items-baseline justify-between">
            <h2 className="h-title text-sm text-quay-navy">Lease-expiry opportunities</h2>
            <Link href="/tasks" className="text-xs font-semibold text-quay-blue hover:underline">
              All expires
            </Link>
          </div>
          <ul className="mt-4 space-y-3">
            {topExpiries.length === 0 && (
              <li className="text-sm text-muted">No upcoming lease expiries.</li>
            )}
            {topExpiries.map(({ b, u }) => {
              const m = monthsUntil(today, new Date(u.lease.expiry));
              return (
                <li key={u.id} className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-bold text-ink">
                      {tenantName(u.tenantId ?? u.lease.tenantId)}
                    </p>
                    <p className="truncate text-xs text-muted">
                      {b.name}, Unit {u.unitNo}, {ownerCompany(b)}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span
                      className={`pill ${
                        m <= 3 ? "bg-quay-red text-white" : "bg-surface-2 text-muted"
                      }`}
                    >
                      {m} mo
                    </span>
                    <span className="text-xs font-semibold text-quay-navy">{zar(rentPa(u))} p.a.</span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        {/* (B) Live tenant briefs */}
        <div className="card p-5">
          <div className="flex items-baseline justify-between">
            <h2 className="h-title text-sm text-quay-navy">Live tenant briefs</h2>
            <Link href="/map" className="text-xs font-semibold text-quay-blue hover:underline">
              New brief
            </Link>
          </div>
          <ul className="mt-4 space-y-3">
            {BRIEFS.map((brief) => {
              const count = fitCount(brief);
              const range = `${int(brief.sizeMin)} to ${int(brief.sizeMax)} sqm${
                brief.amps != null ? `, ${brief.amps} amps` : ""
              }`;
              return (
                <li key={brief.tenant} className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-bold text-ink">{brief.tenant}</p>
                    <p className="truncate text-xs text-muted">{range}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <span className="text-2xl font-bold text-quay-navy">{count}</span>
                    <span className="ml-1 text-xs text-muted">units fit</span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        {/* (C) Owner call-backs */}
        <div className="card p-5">
          <div className="flex items-baseline justify-between">
            <h2 className="h-title text-sm text-quay-navy">Owner call-backs</h2>
            <span className="text-xs font-semibold text-muted">{openCallbacks.length} open</span>
          </div>
          <ul className="mt-4 space-y-3">
            {openCallbacks.length === 0 && (
              <li className="text-sm text-muted">No call-backs due.</li>
            )}
            {openCallbacks.map(({ b, n }) => (
              <li key={n.id} className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-bold text-ink">{b.name}</p>
                  <p className="mt-0.5 text-sm text-ink">{n.text}</p>
                  <p className="mt-1 text-xs text-muted">
                    {n.author}, {noteDate(n.date)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => dismiss(n)}
                  className="btn btn-ghost shrink-0 px-3 py-1 text-xs"
                >
                  Mark done
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
