"use client";

import { useData } from "@/components/providers";
import type { Building, Unit, UnitStatus } from "@/lib/types";

const STATUS_LABEL: Record<UnitStatus, string> = {
  available: "Available",
  let: "Let",
  for_sale: "For sale",
  owner_occupied: "Owner occupied",
};

const zar = new Intl.NumberFormat("en-ZA", { maximumFractionDigits: 0 });
function money(n: number): string {
  return "R " + zar.format(n);
}

/** The unit's price line: rental per m2 if let/available, sale price if for sale. */
function unitPrice(u: Unit): string {
  if (u.salePrice) return money(u.salePrice);
  if (u.grossRentalPerSqm) return `${money(u.grossRentalPerSqm)}/m2`;
  return "-";
}

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">{label}</div>
      <div className="text-sm font-medium text-ink">{value ?? "-"}</div>
    </div>
  );
}

export function PropertyDetail({ building, onBack }: { building: Building; onBack: () => void }) {
  const data = useData();

  const owners = building.ownerIds
    .map((id) => data.owners.find((o) => o.id === id))
    .filter((o): o is NonNullable<typeof o> => Boolean(o));

  const fmtDate = (iso?: string | null) =>
    iso ? new Date(iso).toLocaleDateString("en-ZA", { year: "numeric", month: "short", day: "numeric" }) : "-";

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      {/* Header */}
      <div className="bg-gradient-to-br from-quay-blue to-quay-navy px-5 py-5 text-white">
        <button onClick={onBack} className="mb-3 text-xs font-semibold text-quay-light-blue hover:text-white">
          &larr; Back to list
        </button>
        <h2 className="text-lg font-bold uppercase tracking-tight">{building.name}</h2>
        <p className="text-sm text-white/70">{building.suburb}</p>
      </div>

      <div className="space-y-5 p-5">
        {/* Address */}
        <section className="card p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">Address</div>
              <div className="text-sm font-medium text-ink">{building.address}</div>
              <div className="text-sm text-muted">
                {building.suburb}, {building.city}, {building.province}
              </div>
            </div>
            <span className={`pill pill-${building.status}`}>{STATUS_LABEL[building.status]}</span>
          </div>
        </section>

        {/* Property facts */}
        <section>
          <h3 className="h-title mb-2 text-sm">Property facts</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Fact label="Erf no" value={building.erfNo} />
            <Fact label="Erf size" value={building.erfSize ? `${zar.format(building.erfSize)} m2` : "-"} />
            <Fact label="GLA" value={building.gla ? `${zar.format(building.gla)} m2` : "-"} />
            <Fact label="Zoning" value={building.zoning} />
            <Fact label="Type" value={building.propertyType} />
            <Fact label="Status" value={STATUS_LABEL[building.status]} />
          </div>
        </section>

        {/* Owners */}
        <section>
          <h3 className="h-title mb-2 text-sm">Owner{owners.length > 1 ? "s" : ""}</h3>
          <div className="space-y-2">
            {owners.length === 0 && <div className="text-sm text-muted">No owner on record.</div>}
            {owners.map((o) => (
              <div key={o.id} className="card p-3">
                <div className="text-sm font-semibold text-ink">{o.companyName}</div>
                {o.entityName && o.entityName !== o.companyName && (
                  <div className="text-xs text-muted">{o.entityName}</div>
                )}
                <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                  <Fact label="Contact" value={o.contact} />
                  <Fact label="Tel" value={o.tel} />
                  <Fact label="Cell" value={o.cell} />
                  <Fact label="Email" value={o.email} />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Units */}
        <section>
          <h3 className="h-title mb-2 text-sm">Units</h3>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-line text-left text-[11px] uppercase tracking-wide text-muted">
                  <th className="py-2 pr-2 font-semibold">Unit</th>
                  <th className="py-2 pr-2 font-semibold">Type</th>
                  <th className="py-2 pr-2 font-semibold">Size</th>
                  <th className="py-2 pr-2 font-semibold">Amps</th>
                  <th className="py-2 pr-2 font-semibold">Status</th>
                  <th className="py-2 pr-2 font-semibold">Rate / price</th>
                  <th className="py-2 pr-2 font-semibold">Tenant</th>
                  <th className="py-2 pr-2 font-semibold">Lease expiry</th>
                </tr>
              </thead>
              <tbody>
                {building.units.map((u) => {
                  const tenant = u.tenantId ? data.tenants.find((t) => t.id === u.tenantId) : null;
                  return (
                    <tr key={u.id} className="border-b border-line/60 align-top">
                      <td className="py-2 pr-2 font-medium">{u.unitNo}</td>
                      <td className="py-2 pr-2 text-muted">{u.unitType}</td>
                      <td className="py-2 pr-2">{zar.format(u.sizeSqm)} m2</td>
                      <td className="py-2 pr-2">{u.amps ? `${u.amps}A` : "-"}</td>
                      <td className="py-2 pr-2">
                        <span className={`pill pill-${u.status} !px-2 !py-0.5 !text-[10px]`}>{STATUS_LABEL[u.status]}</span>
                      </td>
                      <td className="py-2 pr-2 whitespace-nowrap">{unitPrice(u)}</td>
                      <td className="py-2 pr-2 text-muted">{tenant?.name ?? "-"}</td>
                      <td className="py-2 pr-2 text-muted whitespace-nowrap">{fmtDate(u.lease?.expiry)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Notes */}
        <section>
          <h3 className="h-title mb-2 text-sm">Notes</h3>
          <div className="space-y-2">
            {building.notes.length === 0 && <div className="text-sm text-muted">No notes yet.</div>}
            {building.notes.map((n) => (
              <div key={n.id} className="card p-3">
                <div className="flex items-center justify-between text-xs text-muted">
                  <span className="font-semibold text-ink">{n.author}</span>
                  <span>{fmtDate(n.date)}</span>
                </div>
                <p className="mt-1 text-sm text-ink">{n.text}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
