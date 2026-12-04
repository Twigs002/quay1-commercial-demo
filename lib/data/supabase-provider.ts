/**
 * Live data provider. Used only when DATA_MODE=live.
 *
 * Reads the normalised Supabase tables and assembles the same denormalised
 * Dataset shape the screens already use (buildings with nested units, notes,
 * photos, and leases on units). Nothing here writes; writes come later with the
 * store methods. Runs on the server (Server Component) via the SSR client so
 * Row Level Security sees the signed-in user.
 */
import { createClient } from "@/lib/supabase/server";
import type {
  Building,
  Dataset,
  Deal,
  DealStage,
  Lease,
  Note,
  Owner,
  Photo,
  Tenant,
  Unit,
  User,
} from "@/lib/types";

export async function getSupabaseDataset(): Promise<Dataset> {
  const sb = createClient();

  // pull every table in parallel
  const [
    usersRes,
    ownersRes,
    tenantsRes,
    buildingsRes,
    buildingOwnersRes,
    buildingManagersRes,
    unitsRes,
    leasesRes,
    notesRes,
    photosRes,
    dealsRes,
  ] = await Promise.all([
    sb.from("app_users").select("*"),
    sb.from("owners").select("*"),
    sb.from("tenants").select("*"),
    sb.from("buildings").select("*"),
    sb.from("building_owners").select("*"),
    sb.from("building_managers").select("*"),
    sb.from("units").select("*"),
    sb.from("leases").select("*"),
    sb.from("notes").select("*"),
    sb.from("photos").select("*"),
    sb.from("deals").select("*"),
  ]);

  const firstError = [
    usersRes, ownersRes, tenantsRes, buildingsRes, buildingOwnersRes,
    buildingManagersRes, unitsRes, leasesRes, notesRes, photosRes, dealsRes,
  ].find((r) => r.error);
  if (firstError?.error) {
    throw new Error(`Supabase read failed: ${firstError.error.message}`);
  }

  const users: User[] = (usersRes.data ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    email: r.email,
    color: r.color ?? "#3D5BA6",
    isBroker: r.is_broker ?? true,
    brochurePhotoUrl: r.brochure_photo_url,
    brochureContact: r.brochure_contact,
    showBrokerBlock: r.show_broker_block ?? false,
  }));

  const owners: Owner[] = (ownersRes.data ?? []).map((r) => ({
    id: r.id,
    companyName: r.company_name,
    entityName: r.entity_name,
    contact: r.contact,
    tel: r.tel,
    cell: r.cell,
    email: r.email,
    marketingOptIn: r.marketing_opt_in ?? false,
    marketingOptInChannel: r.marketing_opt_in_channel,
    marketingOptInDate: r.marketing_opt_in_date,
  }));

  const tenants: Tenant[] = (tenantsRes.data ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    contact: r.contact,
    cell: r.cell,
    email: r.email,
    marketingOptIn: r.marketing_opt_in ?? false,
    marketingOptInChannel: r.marketing_opt_in_channel,
    marketingOptInDate: r.marketing_opt_in_date,
  }));

  // index the join tables and children by building
  const ownersByBuilding = groupMap(buildingOwnersRes.data ?? [], "building_id", "owner_id");
  const managersByBuilding = groupMap(buildingManagersRes.data ?? [], "building_id", "owner_id");

  const leaseByUnit = new Map<string, Lease>();
  (leasesRes.data ?? []).forEach((r) => {
    leaseByUnit.set(r.unit_id, {
      id: r.id,
      unitId: r.unit_id,
      tenantId: r.tenant_id,
      start: r.start_date,
      expiry: r.expiry_date,
      managedByQuay1: r.managed_by_quay1 ?? false,
    });
  });

  const unitsByBuilding = new Map<string, Unit[]>();
  (unitsRes.data ?? []).forEach((r) => {
    const unit: Unit = {
      id: r.id,
      buildingId: r.building_id,
      unitNo: r.unit_no,
      unitType: r.unit_type,
      sizeSqm: Number(r.size_sqm ?? 0),
      status: r.status,
      grossRentalPerSqm: r.gross_rental_per_sqm,
      salePrice: r.sale_price,
      parkingBays: r.parking_bays,
      listingBrokerId: r.listing_broker_id,
      tenantId: r.tenant_id,
      lease: leaseByUnit.get(r.id) ?? null,
      amps: r.amps,
      yardSqm: r.yard_sqm,
      rollerShutters: r.roller_shutters,
      security: r.security,
      description: r.description,
    };
    push(unitsByBuilding, r.building_id, unit);
  });

  const notesByBuilding = new Map<string, Note[]>();
  (notesRes.data ?? []).forEach((r) => {
    push(notesByBuilding, r.building_id, {
      id: r.id,
      buildingId: r.building_id,
      author: r.author,
      date: r.created_at,
      text: r.text,
    });
  });
  // newest note first
  notesByBuilding.forEach((arr) => arr.sort((a, b) => (a.date < b.date ? 1 : -1)));

  const photosByBuilding = new Map<string, Photo[]>();
  (photosRes.data ?? []).forEach((r) => {
    push(photosByBuilding, r.building_id, {
      id: r.id,
      buildingId: r.building_id,
      unitId: r.unit_id,
      url: r.storage_path, // a public or signed URL when live
      name: r.name ?? "",
      showOnBrochure: r.show_on_brochure ?? false,
    });
  });

  const buildings: Building[] = (buildingsRes.data ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    street: r.street ?? "",
    address: r.address ?? "",
    suburb: r.suburb ?? "",
    city: r.city ?? "Cape Town",
    province: r.province ?? "Western Cape",
    lat: Number(r.lat ?? 0),
    lng: Number(r.lng ?? 0),
    erfNo: r.erf_no,
    erfSize: r.erf_size,
    gla: r.gla,
    zoning: r.zoning,
    parking: r.parking,
    security: r.security,
    description: r.description,
    propertyType: r.property_type,
    status: r.status,
    ownerIds: ownersByBuilding.get(r.id) ?? [],
    propertyManagerIds: managersByBuilding.get(r.id) ?? [],
    listingBrokerId: r.listing_broker_id,
    photos: photosByBuilding.get(r.id) ?? [],
    notes: notesByBuilding.get(r.id) ?? [],
    units: unitsByBuilding.get(r.id) ?? [],
  }));

  const deals: Deal[] = (dealsRes.data ?? []).map((r) => ({
    id: r.id,
    broker: r.broker ?? "",
    buildingId: r.building_id,
    unitId: r.unit_id,
    type: r.deal_type,
    value: Number(r.value ?? 0),
    stage: r.stage as DealStage,
    date: r.deal_date,
  }));

  // meta: live reporting figures come later. Sensible defaults so the
  // dashboards render until a reporting view exists.
  const meta = {
    today: new Date().toISOString().slice(0, 10),
    monthlyTarget: 30000000,
    monthlyClosed: [] as { m: string; v: number }[],
    brokerTargets: Object.fromEntries(users.map((u) => [u.name, 7500000])),
    stageWeights: { lead: 0.1, viewing: 0.3, offer: 0.6, signed: 1.0 } as Record<DealStage, number>,
  };

  return { users, owners, tenants, buildings, deals, meta };
}

function push<T>(map: Map<string, T[]>, key: string, value: T) {
  const arr = map.get(key);
  if (arr) arr.push(value);
  else map.set(key, [value]);
}

function groupMap(rows: Record<string, string>[], keyField: string, valueField: string): Map<string, string[]> {
  const m = new Map<string, string[]>();
  rows.forEach((r) => push(m, r[keyField], r[valueField]));
  return m;
}
