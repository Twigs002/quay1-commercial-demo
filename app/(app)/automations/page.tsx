"use client";

import { useMemo, useState } from "react";
import { useData } from "@/components/providers";
import { flagsSummary } from "@/config/flags";
import {
  COPY_DISCLAIMER,
  MONTH_CHECKIN,
  TEMPLATES,
  birthdayEmails,
  expiryCallouts,
  leaseCheckins,
  newYearEmails,
  sendNote,
  type MessageType,
  type RecipientRow,
  type TemplateCopy,
} from "@/lib/automations";

/**
 * Dry-run outbox preview. Shows exactly who each automation WOULD contact for a
 * chosen reference date, how each message is classified under POPIA, and the
 * placeholder template copy. Nothing sends: see the banner and config/flags.ts.
 */

const SECTION_TITLE: Record<MessageType, string> = {
  lease_checkin: "Lease check-in",
  expiry_callout: "Expiry callout",
  birthday: "Birthday",
  new_year: "New year",
};

function StatusPill({ row }: { row: RecipientRow }) {
  const withheld = row.status === "withheld";
  return (
    <span
      className={`pill !px-2 !py-0.5 !text-[10px] ${
        withheld ? "bg-quay-red text-white" : "bg-quay-blue text-white"
      }`}
    >
      {withheld ? "Withheld" : "Dry run"}
    </span>
  );
}

function RecipientTable({ rows }: { rows: RecipientRow[] }) {
  if (rows.length === 0) {
    return <p className="text-sm text-muted">No one would be contacted on this date.</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-line text-[11px] font-semibold uppercase tracking-wide text-muted">
            <th className="py-2 pr-3">Who</th>
            <th className="py-2 pr-3">Channel</th>
            <th className="py-2 pr-3">Marketing</th>
            <th className="py-2 pr-3">Lawful basis</th>
            <th className="py-2 pr-3">Opt-in</th>
            <th className="py-2 pr-3">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-line/60 align-top">
              <td className="py-2 pr-3 font-medium text-ink">
                {r.who}
                {r.detail && <div className="text-xs font-normal text-muted">{r.detail}</div>}
              </td>
              <td className="py-2 pr-3 text-ink">{r.channel}</td>
              <td className="py-2 pr-3">
                <span className={r.isMarketing ? "font-semibold text-quay-red" : "text-ink"}>
                  {r.isMarketing ? "Yes" : "No"}
                </span>
              </td>
              <td className="py-2 pr-3 text-xs text-muted">{r.lawfulBasis}</td>
              <td className="py-2 pr-3 text-ink">{r.optedIn ? "Yes" : "No"}</td>
              <td className="py-2 pr-3">
                <StatusPill row={r} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TemplatePreview({ template }: { template: TemplateCopy }) {
  return (
    <div className="mt-3 rounded-lg border border-line bg-surface-2 p-3 text-sm">
      <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-quay-red">
        {COPY_DISCLAIMER}
      </div>
      <div className="text-ink">
        <span className="font-semibold">Subject:</span> {template.subject}
      </div>
      <p className="mt-1 text-ink">{template.body}</p>
      <p className="mt-2 text-xs text-muted">{template.senderIdentity}</p>
      {template.unsubscribe && <p className="mt-1 text-xs text-muted">{template.unsubscribe}</p>}
    </div>
  );
}

function Section({
  type,
  rows,
}: {
  type: MessageType;
  rows: RecipientRow[];
}) {
  return (
    <section className="card p-5">
      <h2 className="h-title mb-3 text-base">{SECTION_TITLE[type]}</h2>
      <RecipientTable rows={rows} />
      <TemplatePreview template={TEMPLATES[type]} />
    </section>
  );
}

export default function AutomationsPage() {
  const data = useData();
  const [dateStr, setDateStr] = useState<string>(data.meta.today);

  const refDate = useMemo(() => new Date(dateStr), [dateStr]);

  const checkins = useMemo(() => leaseCheckins(data, refDate), [data, refDate]);
  const expiries = useMemo(() => expiryCallouts(data, refDate), [data, refDate]);
  const birthdays = useMemo(() => birthdayEmails(data, refDate), [data, refDate]);
  const newYear = useMemo(() => newYearEmails(data, refDate), [data, refDate]);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6">
      <header>
        <div className="text-xs font-semibold uppercase tracking-[0.18em] text-quay-red">Dry run</div>
        <h1 className="h-title text-2xl">Automated emails</h1>
        <p className="mt-1 text-sm text-muted">Current flags: {flagsSummary()}</p>
      </header>

      <div className="rounded-xl2 border border-quay-yellow bg-quay-yellow/15 p-4 text-sm text-ink">
        <p className="font-semibold">
          Nothing sends. EMAIL_SEND_ENABLED=0 and AUTOMATIONS_ENABLED=0.
        </p>
        <p className="mt-1">This is a preview of who would be contacted. {sendNote()}</p>
      </div>

      <div className="card flex flex-wrap items-center gap-3 p-4">
        <label className="text-[11px] font-semibold uppercase tracking-wide text-muted" htmlFor="refdate">
          Reference date
        </label>
        <input
          id="refdate"
          type="date"
          value={dateStr}
          onChange={(e) => setDateStr(e.target.value)}
          className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink focus:border-quay-blue focus:outline-none"
        />
        <p className="text-xs text-muted">
          Shows exactly who would have received what on this date. Check-ins fire about {MONTH_CHECKIN} months
          into a managed lease, so pick a date to test it.
        </p>
      </div>

      <Section type="lease_checkin" rows={checkins} />
      <Section type="expiry_callout" rows={expiries} />
      <Section type="birthday" rows={birthdays} />
      <Section type="new_year" rows={newYear} />

      <section className="card p-5 text-sm text-ink">
        <h2 className="h-title mb-2 text-base">POPIA note</h2>
        <ul className="list-disc space-y-1 pl-5 text-muted">
          <li>
            Lease check-in and expiry callout are service / relationship messages about a client's own
            lease, so they are not direct marketing (POPIA s69 does not apply).
          </li>
          <li>
            Birthday and new year emails are direct marketing: they need opt-in consent or the narrow
            existing-customer basis, and every one carries sender identity plus an unsubscribe line.
          </li>
          <li>
            A per-contact opt-out is a hard stop. A marketing message to someone without opt-in is
            withheld, no consent.
          </li>
        </ul>
      </section>
    </div>
  );
}
