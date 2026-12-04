"use client";

import { useMemo, useState } from "react";
import { useData } from "@/components/providers";
import type { Building } from "@/lib/types";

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

/* Whole months from `today` to `target`. Negative means already expired. */
function monthsUntil(today: string, target: string): number {
  const t = new Date(today);
  const x = new Date(target);
  let m = (x.getFullYear() - t.getFullYear()) * 12 + (x.getMonth() - t.getMonth());
  if (x.getDate() < t.getDate()) m--;
  return m;
}

const CALLBACK_RE =
  /revisit|follow up|follow-up|call back|chase|rates|clearance|confirm|viewing|mandate|downsize|relocate|testing the market|circle back/i;

interface ExpiryRow {
  unitId: string;
  tenant: string;
  building: string;
  unitNo: string;
  ownerCompany: string;
  expiry: string;
  rentPa: number;
  months: number;
}

interface CallbackRow {
  id: string;
  building: string;
  text: string;
  author: string;
  date: string;
}

export default function TasksPage() {
  const data = useData();
  const today = data.meta.today;

  const tenantName = (id: string | null | undefined) =>
    data.tenants.find((t) => t.id === id)?.name ?? "Unknown tenant";
  const ownerCompany = (b: Building) =>
    data.owners.find((o) => o.id === b.ownerIds[0])?.companyName ?? "";

  // All let units with a lease expiry, mapped to expiry rows.
  const allRows = useMemo<ExpiryRow[]>(() => {
    const rows: ExpiryRow[] = [];
    for (const b of data.buildings) {
      for (const u of b.units) {
        if (u.status !== "let" || !u.lease?.expiry) continue;
        const rentPa = (u.grossRentalPerSqm ?? 0) * u.sizeSqm * 12;
        rows.push({
          unitId: u.id,
          tenant: tenantName(u.tenantId ?? u.lease.tenantId),
          building: b.name,
          unitNo: u.unitNo,
          ownerCompany: ownerCompany(b),
          expiry: u.lease.expiry,
          rentPa,
          months: monthsUntil(today, u.lease.expiry),
        });
      }
    }
    return rows.sort((a, b) => a.months - b.months);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, today]);

  const allNotes = useMemo<CallbackRow[]>(() => {
    const rows: CallbackRow[] = [];
    for (const b of data.buildings) {
      for (const n of b.notes) {
        if (CALLBACK_RE.test(n.text)) {
          rows.push({
            id: n.id,
            building: b.name,
            text: n.text,
            author: n.author,
            date: n.date,
          });
        }
      }
    }
    return rows.sort((a, b) => +new Date(b.date) - +new Date(a.date));
  }, [data]);

  // Local state: contacted rows and done notes drop out of view.
  const [contacted, setContacted] = useState<Set<string>>(new Set());
  const [done, setDone] = useState<Set<string>>(new Set());

  const rows = allRows.filter((r) => !contacted.has(r.unitId));
  const notes = allNotes.filter((n) => !done.has(n.id));

  const within6 = rows.filter((r) => r.months <= 6).length;
  const rentAtStake = rows
    .filter((r) => r.months <= 12)
    .reduce((s, r) => s + r.rentPa, 0);
  const callbacksOpen = notes.length;

  const actNow = rows.filter((r) => r.months <= 3);
  const planRenewal = rows.filter((r) => r.months >= 4 && r.months <= 6);
  const horizon = rows.filter((r) => r.months >= 7 && r.months <= 12);

  function markContacted(unitId: string) {
    setContacted((prev) => new Set(prev).add(unitId));
  }
  function markDone(id: string) {
    setDone((prev) => new Set(prev).add(id));
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-muted">
            Follow-ups
          </p>
          <h1 className="h-title text-3xl md:text-4xl">
            Lease expiries &amp; call-backs
          </h1>
        </div>
        <div className="flex flex-wrap gap-6">
          <Stat label="Leases within 6 mo" value={String(within6)} />
          <Stat label="Rent at stake within 12 mo" value={money(rentAtStake)} />
          <Stat label="Call-backs open" value={String(callbacksOpen)} />
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Left: tiered expiry groups */}
        <div className="space-y-4">
          <ExpiryGroup
            dot="bg-quay-red"
            title="Act now"
            sub="Expired or within 3 months"
            rows={actNow}
            onContacted={markContacted}
          />
          <ExpiryGroup
            dot="bg-quay-yellow"
            title="Plan the renewal"
            sub="4 to 6 months"
            rows={planRenewal}
            onContacted={markContacted}
          />
          <ExpiryGroup
            dot="bg-muted"
            title="On the horizon"
            sub="7 to 12 months"
            rows={horizon}
            onContacted={markContacted}
          />
        </div>

        {/* Right: owner call-backs */}
        <div className="card p-5">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wide text-quay-navy">
              Owner call-backs
            </h2>
            <span className="text-xs font-semibold text-muted">
              {notes.length} open
            </span>
          </div>
          <div className="space-y-3">
            {notes.length === 0 && (
              <p className="text-sm text-muted">Nothing outstanding.</p>
            )}
            {notes.map((n) => (
              <div
                key={n.id}
                className="rounded-xl2 border border-line p-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-ink">{n.building}</p>
                    <p className="mt-1 text-sm text-ink">{n.text}</p>
                    <p className="mt-1 text-xs text-muted">
                      {n.author}, {fmtDate(n.date)}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost shrink-0 px-3 py-1 text-xs"
                    onClick={() => markDone(n.id)}
                  >
                    Mark done
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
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

function ExpiryGroup({
  dot,
  title,
  sub,
  rows,
  onContacted,
}: {
  dot: string;
  title: string;
  sub: string;
  rows: ExpiryRow[];
  onContacted: (unitId: string) => void;
}) {
  return (
    <section className="card p-5">
      <div className="mb-3 flex items-center gap-2">
        <span className={`h-3 w-3 rounded-full ${dot}`} />
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wide text-quay-navy">
            {title}
          </h2>
          <p className="text-xs text-muted">{sub}</p>
        </div>
      </div>
      <div className="divide-y divide-line">
        {rows.length === 0 && (
          <p className="py-2 text-sm text-muted">Nothing here.</p>
        )}
        {rows.map((r) => (
          <div
            key={r.unitId}
            className="flex items-start justify-between gap-3 py-3"
          >
            <div>
              <p className="font-semibold text-ink">{r.tenant}</p>
              <p className="text-xs text-muted">
                {r.building}, Unit {r.unitNo}, {r.ownerCompany}
              </p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              <p className="text-sm font-semibold text-ink">
                {fmtDate(r.expiry)}
              </p>
              <p className="text-xs text-muted">{money(r.rentPa)} p.a.</p>
              <button
                type="button"
                className="btn btn-ghost px-3 py-1 text-xs"
                onClick={() => onContacted(r.unitId)}
              >
                Mark contacted
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
