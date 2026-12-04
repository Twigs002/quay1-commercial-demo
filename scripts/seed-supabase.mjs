/**
 * Loads the FICTIONAL seed into a Supabase project, so the live app has data
 * to show while real stock is captured. Fictional only: no real names, numbers
 * or addresses.
 *
 * You run this, not me. It needs two environment variables, which you set in
 * your shell for the one command (they are never committed):
 *
 *   NEXT_PUBLIC_SUPABASE_URL=...   SUPABASE_SERVICE_ROLE_KEY=...   node scripts/seed-supabase.mjs
 *
 * The service role key bypasses Row Level Security so the seed can insert. Use
 * it only for this, from your machine, and never put it in the repo or the
 * browser. Re-running clears the tables first, so it is safe to run again.
 */
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY first.");
  process.exit(1);
}
const sb = createClient(url, key, { auth: { persistSession: false } });

// load the fictional seed. It is TypeScript, so read it through a tiny transpile-free
// shim: we import the compiled shape by evaluating the exported object. Simplest and
// dependency-free: parse the data from a JSON snapshot the build writes. If that file
// is missing, tell the user to run "npm run build" once first.
const require = createRequire(import.meta.url);
let data;
try {
  const snapshot = readFileSync(new URL("../lib/data/seed.snapshot.json", import.meta.url), "utf8");
  data = JSON.parse(snapshot);
} catch {
  console.error("Missing lib/data/seed.snapshot.json. Run: npm run snapshot");
  process.exit(1);
}

async function run() {
  // clear in dependency order
  for (const t of ["deals", "notes", "photos", "leases", "building_managers", "building_owners", "units", "buildings", "tenants", "owners", "app_users"]) {
    await sb.from(t).delete().neq("id", "00000000-0000-0000-0000-000000000000");
  }

  // insert parents first. Note: the fictional ids (b1, o1, ...) are text, but the
  // schema uses uuid primary keys with defaults. For a clean live start we let the
  // database generate uuids and keep a local map from the seed id to the new uuid.
  const idMap = new Map();

  const owners = data.owners.map((o) => ({
    company_name: o.companyName, entity_name: o.entityName, contact: o.contact,
    tel: o.tel, cell: o.cell, email: o.email, marketing_opt_in: o.marketingOptIn,
    marketing_opt_in_channel: o.marketingOptInChannel, marketing_opt_in_date: o.marketingOptInDate,
  }));
  const ownerRows = await insert("owners", owners, data.owners);
  data.owners.forEach((o, i) => idMap.set(o.id, ownerRows[i].id));

  const tenants = data.tenants.map((t) => ({
    name: t.name, contact: t.contact, cell: t.cell, email: t.email,
    marketing_opt_in: t.marketingOptIn, marketing_opt_in_channel: t.marketingOptInChannel,
    marketing_opt_in_date: t.marketingOptInDate,
  }));
  const tenantRows = await insert("tenants", tenants, data.tenants);
  data.tenants.forEach((t, i) => idMap.set(t.id, tenantRows[i].id));

  const users = data.users.map((u) => ({
    name: u.name, email: u.email, color: u.color, is_broker: u.isBroker,
    brochure_photo_url: u.brochurePhotoUrl, brochure_contact: u.brochureContact,
    show_broker_block: u.showBrokerBlock,
  }));
  const userRows = await insert("app_users", users, data.users);
  data.users.forEach((u, i) => idMap.set(u.id, userRows[i].id));

  const buildings = data.buildings.map((b) => ({
    name: b.name, street: b.street, address: b.address, suburb: b.suburb, city: b.city,
    province: b.province, lat: b.lat, lng: b.lng, erf_no: b.erfNo, erf_size: b.erfSize,
    gla: b.gla, zoning: b.zoning, parking: b.parking ?? null, security: b.security ?? null,
    description: b.description ?? null, property_type: b.propertyType, status: b.status,
    listing_broker_id: b.listingBrokerId ? idMap.get(b.listingBrokerId) : null,
  }));
  const buildingRows = await insert("buildings", buildings, data.buildings);
  data.buildings.forEach((b, i) => idMap.set(b.id, buildingRows[i].id));

  // join tables
  const boRows = [];
  const bmRows = [];
  for (const b of data.buildings) {
    for (const oid of b.ownerIds) boRows.push({ building_id: idMap.get(b.id), owner_id: idMap.get(oid) });
    for (const mid of b.propertyManagerIds) bmRows.push({ building_id: idMap.get(b.id), owner_id: idMap.get(mid) });
  }
  if (boRows.length) await sb.from("building_owners").insert(boRows);
  if (bmRows.length) await sb.from("building_managers").insert(bmRows);

  // units, then leases and notes referencing the new unit ids
  for (const b of data.buildings) {
    const unitPayload = b.units.map((u) => ({
      building_id: idMap.get(b.id), unit_no: u.unitNo, unit_type: u.unitType, size_sqm: u.sizeSqm,
      status: u.status, gross_rental_per_sqm: u.grossRentalPerSqm, sale_price: u.salePrice,
      parking_bays: u.parkingBays, listing_broker_id: u.listingBrokerId ? idMap.get(u.listingBrokerId) : null,
      tenant_id: u.tenantId ? idMap.get(u.tenantId) : null, amps: u.amps, yard_sqm: u.yardSqm,
      roller_shutters: u.rollerShutters, security: u.security, description: u.description ?? null,
    }));
    const unitRows = unitPayload.length ? await insert("units", unitPayload, b.units) : [];
    b.units.forEach((u, i) => idMap.set(u.id, unitRows[i].id));

    const leasePayload = b.units.filter((u) => u.lease).map((u) => ({
      unit_id: idMap.get(u.id), tenant_id: idMap.get(u.lease.tenantId),
      start_date: u.lease.start, expiry_date: u.lease.expiry, managed_by_quay1: u.lease.managedByQuay1,
    }));
    if (leasePayload.length) await sb.from("leases").insert(leasePayload);

    const notePayload = b.notes.map((n) => ({ building_id: idMap.get(b.id), author: n.author, text: n.text, created_at: n.date }));
    if (notePayload.length) await sb.from("notes").insert(notePayload);
  }

  // deals
  const dealPayload = data.deals.map((d) => ({
    broker: d.broker, building_id: idMap.get(d.buildingId),
    unit_id: d.unitId ? idMap.get(d.unitId) : null, deal_type: d.type, value: d.value,
    stage: d.stage, deal_date: d.date,
  }));
  if (dealPayload.length) await sb.from("deals").insert(dealPayload);

  console.log("Seeded fictional data:",
    `${data.buildings.length} buildings, ${data.owners.length} owners, ${data.tenants.length} tenants, ${data.deals.length} deals.`);
}

async function insert(table, payload, _src) {
  const { data: rows, error } = await sb.from(table).insert(payload).select("id");
  if (error) { console.error(`Insert into ${table} failed:`, error.message); process.exit(1); }
  return rows;
}

run().then(() => process.exit(0));
