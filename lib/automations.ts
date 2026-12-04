/**
 * Automated client emails, computed INERT behind guard flags.
 *
 * This module only COMPUTES who an automation would contact for a given
 * reference date, classifies each message under POPIA, and returns the plan.
 * It sends nothing. While EMAIL_SEND_ENABLED=0 and AUTOMATIONS_ENABLED=0 (the
 * resting state, see config/flags.ts) every row is a dry run. No JSX here: the
 * preview page renders these shapes.
 *
 * POPIA s69 (direct marketing by electronic communication):
 *   - A LEASE CHECK-IN (a friendly check-up about 9 months into a lease Quay 1
 *     placed or manages) is a service / relationship message, NOT direct
 *     marketing.
 *   - An EXPIRY CALLOUT (lease expiring within 3 months) is a service contact
 *     about the client's own lease, NOT direct marketing.
 *   - BIRTHDAY and NEW YEAR emails ARE direct marketing: they need opt-in
 *     consent (or the narrow existing-customer basis) and must carry sender
 *     identity plus a working unsubscribe. A per-contact opt-out is a hard stop.
 *
 * Emails would send from the broker's own inbox, so a client's reply comes
 * straight back to the broker, not to a no-reply address.
 */
import { FLAGS } from "@/config/flags";
import type { Dataset } from "@/lib/types";

/**
 * The lease check-in month count. A lease is "checked in on" about this many
 * months into its term. Configurable: Pagan can move this without code changes
 * beyond this constant.
 */
export const MONTH_CHECKIN = 9;

/** How far ahead an expiry callout looks, in months. */
export const EXPIRY_HORIZON_MONTHS = 3;

export type MessageType = "lease_checkin" | "expiry_callout" | "birthday" | "new_year";

/** dry_run: would send in a real run, held only by the flags. withheld: a reason blocks it. */
export type SendStatus = "dry_run" | "withheld";

export interface RecipientRow {
  who: string; // contact or company name
  channel: string; // the email address, or a note that none is captured yet
  messageType: MessageType;
  isMarketing: boolean;
  lawfulBasis: string;
  optedIn: boolean;
  status: SendStatus;
  /** Why a row is withheld, or extra context (for example the lease expiry date). */
  detail?: string;
}

export interface TemplateCopy {
  subject: string;
  body: string;
  senderIdentity: string;
  /** Present only on direct-marketing templates (s69 requires it). */
  unsubscribe?: string;
}

/* -------- date helpers (no libraries, UTC-safe enough for whole-month math) -------- */

function parseDate(iso: string): Date {
  return new Date(iso);
}

/** Whole calendar months from `from` to `to` (negative if `to` is earlier). */
function monthsBetween(from: Date, to: Date): number {
  return (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
}

function addMonths(d: Date, n: number): Date {
  const r = new Date(d);
  r.setMonth(r.getMonth() + n);
  return r;
}

/* -------- template copy (every line is a placeholder for Pagan to approve) -------- */

export const COPY_DISCLAIMER = "COPY TO BE APPROVED. Pagan writes or approves every template before any send.";

const SENDER_IDENTITY = "Sent by {{brokerName}}, Quay 1 Commercial, quay1.co.za.";
const UNSUBSCRIBE_LINE =
  "You are receiving this because you opted in to updates from Quay 1. Reply STOP or click unsubscribe to opt out at any time.";

export const TEMPLATES: Record<MessageType, TemplateCopy> = {
  lease_checkin: {
    subject: "Checking in on your space with Quay 1",
    body: "Hi {{name}}, you are about {{months}} months into your lease. Just checking everything is working well in the unit and whether there is anything we can help with.",
    senderIdentity: SENDER_IDENTITY,
  },
  expiry_callout: {
    subject: "Your lease is coming up for renewal",
    body: "Hi {{name}}, your lease at {{building}} expires on {{expiry}}. Shall we set up a quick call to talk through renewal or your options.",
    senderIdentity: SENDER_IDENTITY,
  },
  birthday: {
    subject: "Happy birthday from Quay 1",
    body: "Hi {{name}}, wishing you a great day from all of us at Quay 1 Commercial.",
    senderIdentity: SENDER_IDENTITY,
    unsubscribe: UNSUBSCRIBE_LINE,
  },
  new_year: {
    subject: "Best wishes for the new year from Quay 1",
    body: "Hi {{name}}, thank you for working with us this year. Wishing you a strong new year from the Quay 1 Commercial team.",
    senderIdentity: SENDER_IDENTITY,
    unsubscribe: UNSUBSCRIBE_LINE,
  },
};

/** One line to show on the preview, built from the live flags. */
export function sendNote(): string {
  return (
    "Emails would send from the broker's own inbox, so client replies come back to the broker. " +
    `Nothing sends while EMAIL_SEND_ENABLED=${FLAGS.EMAIL_SEND_ENABLED ? 1 : 0} and ` +
    `AUTOMATIONS_ENABLED=${FLAGS.AUTOMATIONS_ENABLED ? 1 : 0}.`
  );
}

/* -------- shared lawful-basis strings -------- */

const BASIS_SERVICE_CHECKIN =
  "Service / relationship message about a lease Quay 1 manages. Not direct marketing (POPIA s69 does not apply).";
const BASIS_SERVICE_EXPIRY =
  "Service contact about the client's own lease expiry. Not direct marketing (POPIA s69 does not apply).";
const BASIS_MARKETING =
  "Direct marketing (POPIA s69): needs opt-in consent or the existing-customer basis, plus sender identity and unsubscribe.";

/* -------- channel / status helpers -------- */

/**
 * Resolve the channel and send status for one contact.
 *
 * Service messages (not marketing) would send once an email is on file.
 * Marketing messages are withheld without opt-in, as a hard stop, even if an
 * email is on file. Either way, nothing actually sends while the flags are off,
 * so a sendable row rests at "dry_run".
 */
function resolve(
  email: string | null | undefined,
  isMarketing: boolean,
  optedIn: boolean,
): { channel: string; status: SendStatus; detail?: string } {
  if (isMarketing && !optedIn) {
    return {
      channel: email ?? "email not captured yet",
      status: "withheld",
      detail: "withheld, no consent",
    };
  }
  if (!email) {
    return { channel: "email not captured yet", status: "withheld", detail: "withheld, no email on file" };
  }
  return { channel: email, status: "dry_run" };
}

/* -------- the four computations -------- */

/**
 * Tenants whose managed-by-Quay1 lease is about MONTH_CHECKIN months into its
 * term at refDate. A relationship check-up, not marketing.
 */
export function leaseCheckins(data: Dataset, refDate: Date): RecipientRow[] {
  const rows: RecipientRow[] = [];
  for (const b of data.buildings) {
    for (const u of b.units) {
      const lease = u.lease;
      if (!lease || !lease.managedByQuay1) continue;
      if (monthsBetween(parseDate(lease.start), refDate) !== MONTH_CHECKIN) continue;
      const tenant = data.tenants.find((t) => t.id === lease.tenantId);
      if (!tenant) continue;
      const r = resolve(tenant.email, false, tenant.marketingOptIn);
      rows.push({
        who: tenant.name,
        channel: r.channel,
        messageType: "lease_checkin",
        isMarketing: false,
        lawfulBasis: BASIS_SERVICE_CHECKIN,
        optedIn: tenant.marketingOptIn,
        status: r.status,
        detail: r.detail ?? `${b.name}, about ${MONTH_CHECKIN} months in`,
      });
    }
  }
  return rows;
}

/**
 * Leases expiring within EXPIRY_HORIZON_MONTHS of refDate, with the tenant,
 * their broker, the building and the expiry date. A service contact, not
 * marketing. Covers managed and unmanaged leases: the broker handling the unit
 * would reach out either way.
 */
export function expiryCallouts(data: Dataset, refDate: Date): RecipientRow[] {
  const horizon = addMonths(refDate, EXPIRY_HORIZON_MONTHS);
  const rows: RecipientRow[] = [];
  for (const b of data.buildings) {
    for (const u of b.units) {
      const lease = u.lease;
      if (!lease) continue;
      const expiry = parseDate(lease.expiry);
      if (expiry < refDate || expiry > horizon) continue;
      const tenant = data.tenants.find((t) => t.id === lease.tenantId);
      if (!tenant) continue;
      const broker = u.listingBrokerId
        ? data.users.find((usr) => usr.id === u.listingBrokerId)
        : null;
      const brokerName = broker?.name ?? "Unassigned broker";
      const r = resolve(tenant.email, false, tenant.marketingOptIn);
      const expiryLabel = expiry.toLocaleDateString("en-ZA", {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
      rows.push({
        who: `${tenant.name} (broker: ${brokerName})`,
        channel: r.channel,
        messageType: "expiry_callout",
        isMarketing: false,
        lawfulBasis: BASIS_SERVICE_EXPIRY,
        optedIn: tenant.marketingOptIn,
        status: r.status,
        detail: r.detail ?? `${b.name}, expires ${expiryLabel}`,
      });
    }
  }
  return rows;
}

/**
 * Birthday emails are direct marketing and are SKIPPED here: the fictional seed
 * has no birthday field, and we never fabricate one. Returns a single clearly
 * labelled note row explaining the gap and the lawful basis required.
 */
export function birthdayEmails(_data: Dataset, _refDate: Date): RecipientRow[] {
  return [
    {
      who: "No recipients computed",
      channel: "n/a",
      messageType: "birthday",
      isMarketing: true,
      lawfulBasis: BASIS_MARKETING,
      optedIn: false,
      status: "withheld",
      detail:
        "Needs a birthday field captured per contact first. Not fabricated. As direct marketing it also needs opt-in consent and an unsubscribe line.",
    },
  ];
}

/**
 * New year emails, if refDate falls in late December or early January: clients
 * Quay 1 has placed (tenants on a managed-by-Quay1 lease) who have opted in.
 * Direct marketing, so opt-in is required and a without-consent contact is
 * withheld.
 */
export function newYearEmails(data: Dataset, refDate: Date): RecipientRow[] {
  const month = refDate.getMonth(); // 0 = Jan, 11 = Dec
  const day = refDate.getDate();
  const inWindow = (month === 11 && day >= 18) || (month === 0 && day <= 10);
  if (!inWindow) return [];

  const rows: RecipientRow[] = [];
  const seen = new Set<string>();
  for (const b of data.buildings) {
    for (const u of b.units) {
      const lease = u.lease;
      if (!lease || !lease.managedByQuay1) continue;
      const tenant = data.tenants.find((t) => t.id === lease.tenantId);
      if (!tenant || seen.has(tenant.id)) continue;
      seen.add(tenant.id);
      const r = resolve(tenant.email, true, tenant.marketingOptIn);
      rows.push({
        who: tenant.name,
        channel: r.channel,
        messageType: "new_year",
        isMarketing: true,
        lawfulBasis: BASIS_MARKETING,
        optedIn: tenant.marketingOptIn,
        status: r.status,
        detail: r.detail,
      });
    }
  }
  return rows;
}
