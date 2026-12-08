/**
 * Data model for the commercial map and stock platform.
 *
 * Shapes mirror the Supabase schema in supabase/migrations/0001_init.sql.
 * A building has many units. Owners and tenants are separate parties joined
 * to units through leases. One owner can own many buildings, and a sectional
 * title building can have many owners and property managers. Notes are
 * append only. Contact details are captured by brokers, never pulled from a
 * tracing tool (POPIA s12, PPA Code).
 */

export type UnitStatus = "available" | "let" | "for_sale" | "owner_occupied";
export type BuildingStatus = "available" | "let" | "for_sale";
export type PropertyType = "Freehold" | "Sectional Title";
export type UnitType = "Industrial" | "Office" | "Warehouse" | "Retail";
export type DealStage = "lead" | "viewing" | "offer" | "signed";
export type DealType = "lease" | "sale";

export interface User {
  id: string;
  name: string;
  email: string;
  color: string;
  isBroker: boolean;
  brochurePhotoUrl?: string | null; // placeholder only, never a real photo
  brochureContact?: string | null;
  showBrokerBlock: boolean;
}

export interface Owner {
  id: string;
  companyName: string;
  entityName?: string | null;
  contact?: string | null;
  tel?: string | null; // captured by brokers only
  cell?: string | null;
  email?: string | null;
  marketingOptIn: boolean; // POPIA s69, defaults false
  marketingOptInChannel?: string | null;
  marketingOptInDate?: string | null;
}

export interface Tenant {
  id: string;
  name: string;
  contact?: string | null;
  cell?: string | null;
  email?: string | null;
  marketingOptIn: boolean;
  marketingOptInChannel?: string | null;
  marketingOptInDate?: string | null;
}

export interface Lease {
  id: string;
  unitId: string;
  tenantId: string;
  start: string; // ISO date
  expiry: string; // ISO date
  managedByQuay1: boolean; // drives the 9 month check-in
}

export interface Note {
  id: string;
  buildingId: string;
  author: string; // user name
  date: string; // ISO timestamp, set on create, never edited
  text: string;
}

/** A single field can be marked internal only and kept off the brochure. */
export interface Unit {
  id: string;
  buildingId: string;
  unitNo: string;
  unitType: UnitType;
  sizeSqm: number;
  status: UnitStatus;
  grossRentalPerSqm?: number | null;
  salePrice?: number | null;
  parkingBays?: number | null;
  listingBrokerId?: string | null; // other brokers ask this broker, not the landlord
  tenantId?: string | null;
  lease?: Lease | null;
  description?: string | null; // per-unit brochure Description (item 8)
  youtubeVideoId?: string | null; // 11 char YouTube ID for the branded walkthrough video
  // internal-only fields: not shown on the brochure by default
  amps?: number | null;
  yardSqm?: number | null;
  rollerShutters?: string | null;
  security?: string | null;
}

export interface Photo {
  id: string;
  buildingId: string;
  unitId?: string | null;
  url: string;
  name: string;
  showOnBrochure: boolean;
}

export interface Building {
  id: string;
  name: string;
  street: string; // for street search
  address: string;
  suburb: string;
  city: string;
  province: string;
  lat: number;
  lng: number;
  erfNo?: string | null;
  erfSize?: number | null; // land size, m2
  gla?: number | null; // gross lettable area, m2
  zoning?: string | null;
  parking?: string | null; // e.g. "20 bays, basement" (brochure key fact)
  security?: string | null; // building-level security (brochure key fact)
  description?: string | null; // the brochure Description (was "Headline note"), item 8
  youtubeVideoId?: string | null; // 11 char YouTube ID for the branded walkthrough video
  propertyType: PropertyType;
  status: BuildingStatus;
  ownerIds: string[]; // many for sectional title
  propertyManagerIds: string[];
  listingBrokerId?: string | null;
  photos: Photo[];
  notes: Note[];
  units: Unit[];
}

export interface Deal {
  id: string;
  broker: string;
  buildingId: string;
  unitId?: string | null;
  type: DealType;
  value: number;
  stage: DealStage;
  date: string;
}

export interface Dataset {
  users: User[];
  owners: Owner[];
  tenants: Tenant[];
  buildings: Building[];
  deals: Deal[];
  meta: {
    today: string;
    monthlyTarget: number;
    monthlyClosed: { m: string; v: number }[];
    brokerTargets: Record<string, number>;
    stageWeights: Record<DealStage, number>;
  };
}
