-- Quay 1 Commercial: initial schema.
-- INERT: this migration is authored, not applied. Pagan applies it to the
-- Supabase project herself. No migration is run against a live project from here.
--
-- Model: a building has many units. Owners and tenants are separate parties,
-- joined to units through leases. A building can have many owners (sectional
-- title) and many property managers. Notes are append only. Contact details
-- are captured by brokers, never pulled from a tracing tool (POPIA s12).

create extension if not exists "pgcrypto";

-- ----- app users (brokers and staff) -----
create table if not exists app_users (
  id            uuid primary key default gen_random_uuid(),
  auth_user_id  uuid unique,                 -- maps to auth.users when live
  name          text not null,
  email         text not null unique,
  color         text,
  is_broker     boolean not null default true,
  brochure_photo_url text,                    -- placeholder only, never a real photo
  brochure_contact   text,
  show_broker_block  boolean not null default false,
  created_at    timestamptz not null default now()
);

-- ----- owners (landlords). POPIA: marketing opt-in tracked per s69 -----
create table if not exists owners (
  id            uuid primary key default gen_random_uuid(),
  company_name  text not null,
  entity_name   text,
  contact       text,
  tel           text,
  cell          text,
  email         text,
  marketing_opt_in       boolean not null default false,
  marketing_opt_in_channel text,
  marketing_opt_in_date  date,
  created_at    timestamptz not null default now()
);

-- ----- tenants -----
create table if not exists tenants (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  contact       text,
  cell          text,
  email         text,
  marketing_opt_in       boolean not null default false,
  marketing_opt_in_channel text,
  marketing_opt_in_date  date,
  created_at    timestamptz not null default now()
);

-- ----- buildings -----
create table if not exists buildings (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  street        text,
  address       text,
  suburb        text,
  city          text default 'Cape Town',
  province      text default 'Western Cape',
  lat           double precision,
  lng           double precision,
  erf_no        text,
  erf_size      numeric,                      -- land size, m2
  gla           numeric,                      -- gross lettable area, m2
  zoning        text,
  property_type text not null default 'Freehold',  -- Freehold | Sectional Title
  status        text not null default 'available', -- available | let | for_sale
  listing_broker_id uuid references app_users(id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- a building can have many owners and many property managers
create table if not exists building_owners (
  building_id uuid references buildings(id) on delete cascade,
  owner_id    uuid references owners(id) on delete cascade,
  primary key (building_id, owner_id)
);
create table if not exists building_managers (
  building_id uuid references buildings(id) on delete cascade,
  owner_id    uuid references owners(id) on delete cascade,  -- managers modelled as owners-table parties
  primary key (building_id, owner_id)
);

-- ----- units. internal-only fields kept off the brochure by default -----
create table if not exists units (
  id            uuid primary key default gen_random_uuid(),
  building_id   uuid not null references buildings(id) on delete cascade,
  unit_no       text not null,
  unit_type     text not null default 'Industrial',  -- Industrial | Office | Warehouse | Retail
  size_sqm      numeric,
  status        text not null default 'available',    -- available | let | for_sale | owner_occupied
  gross_rental_per_sqm numeric,
  sale_price    numeric,
  parking_bays  integer,
  listing_broker_id uuid references app_users(id),
  tenant_id     uuid references tenants(id),
  -- internal only (not shown on brochure unless a field is flagged on)
  amps          integer,
  yard_sqm      numeric,
  roller_shutters text,
  security      text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- per-field brochure visibility (default off for internal fields)
create table if not exists unit_brochure_fields (
  unit_id    uuid references units(id) on delete cascade,
  field      text,                            -- e.g. amps, yard_sqm, roller_shutters, security
  show_on_brochure boolean not null default false,
  primary key (unit_id, field)
);

-- ----- leases -----
create table if not exists leases (
  id            uuid primary key default gen_random_uuid(),
  unit_id       uuid not null references units(id) on delete cascade,
  tenant_id     uuid not null references tenants(id),
  start_date    date,
  expiry_date   date,
  managed_by_quay1 boolean not null default false,  -- drives the 9 month check-in
  created_at    timestamptz not null default now()
);

-- ----- notes: append only. author and timestamp, never edited -----
create table if not exists notes (
  id            uuid primary key default gen_random_uuid(),
  building_id   uuid not null references buildings(id) on delete cascade,
  author        text not null,
  text          text not null,
  created_at    timestamptz not null default now()
);

-- ----- photos -----
create table if not exists photos (
  id            uuid primary key default gen_random_uuid(),
  building_id   uuid not null references buildings(id) on delete cascade,
  unit_id       uuid references units(id) on delete cascade,
  storage_path  text not null,               -- Supabase Storage path when live
  name          text,
  show_on_brochure boolean not null default true,
  created_at    timestamptz not null default now()
);

-- ----- documents: one logical folder per property. Drive mirror is guarded -----
create table if not exists documents (
  id            uuid primary key default gen_random_uuid(),
  building_id   uuid not null references buildings(id) on delete cascade,
  doc_type      text,                         -- e.g. landlord_id, offer_to_lease, lease_agreement
  name          text,
  storage_path  text,
  drive_file_id text,                         -- set only when DRIVE_WRITE_ENABLED=1
  created_at    timestamptz not null default now(),
  -- PPA s55 and reg 40: public communications and agreements kept five years,
  -- then POPIA s14 deletion. retention_until drives the deletion trigger.
  retention_until date
);

-- ----- deals / pipeline -----
create table if not exists deals (
  id            uuid primary key default gen_random_uuid(),
  broker        text,
  building_id   uuid references buildings(id) on delete set null,
  unit_id       uuid references units(id) on delete set null,
  deal_type     text,                         -- lease | sale
  value         numeric,
  stage         text not null default 'lead', -- lead | viewing | offer | signed
  deal_date     date,
  created_at    timestamptz not null default now()
);

-- ----- dry-run email outbox. EMAIL_SEND_ENABLED=0 writes here, nothing sends -----
create table if not exists email_outbox (
  id            uuid primary key default gen_random_uuid(),
  to_party_type text,                         -- owner | tenant
  to_party_id   uuid,
  to_email      text,
  template      text,                         -- lease_checkin | expiry_callout | birthday | new_year
  is_marketing  boolean not null default false,
  subject       text,
  body_preview  text,
  computed_for_date date,
  would_send_from text,                       -- the broker's own inbox
  status        text not null default 'dry_run',  -- dry_run until EMAIL_SEND_ENABLED=1
  created_at    timestamptz not null default now()
);

-- ----- automation dry-run log. AUTOMATIONS_ENABLED=0 writes here only -----
create table if not exists automation_log (
  id            uuid primary key default gen_random_uuid(),
  job           text,                         -- lease_checkin | expiry_reminder | birthday | new_year | drive_folder
  computed_for_date date,
  would_affect  jsonb,                        -- who or what it would have contacted or created
  created_at    timestamptz not null default now()
);

-- ----- POPIA objections / opt-outs: a hard stop the system must honour (s11(4), s69) -----
create table if not exists marketing_objections (
  id            uuid primary key default gen_random_uuid(),
  party_type    text,                         -- owner | tenant
  party_id      uuid,
  channel       text,                         -- all | email | whatsapp | sms | call
  created_at    timestamptz not null default now()
);

-- keep updated_at fresh
create or replace function set_updated_at() returns trigger as $$
begin new.updated_at = now(); return new; end; $$ language plpgsql;
drop trigger if exists trg_buildings_updated on buildings;
create trigger trg_buildings_updated before update on buildings for each row execute function set_updated_at();
drop trigger if exists trg_units_updated on units;
create trigger trg_units_updated before update on units for each row execute function set_updated_at();

-- ----- Row Level Security -----
-- Enable RLS everywhere. Policies below grant access to authenticated staff only.
-- Notes get select and insert but no update or delete, enforcing append only.
alter table app_users enable row level security;
alter table owners enable row level security;
alter table tenants enable row level security;
alter table buildings enable row level security;
alter table building_owners enable row level security;
alter table building_managers enable row level security;
alter table units enable row level security;
alter table unit_brochure_fields enable row level security;
alter table leases enable row level security;
alter table notes enable row level security;
alter table photos enable row level security;
alter table documents enable row level security;
alter table deals enable row level security;
alter table email_outbox enable row level security;
alter table automation_log enable row level security;
alter table marketing_objections enable row level security;

-- authenticated staff can read and write the operational tables
do $$
declare t text;
begin
  foreach t in array array[
    'owners','tenants','buildings','building_owners','building_managers','units',
    'unit_brochure_fields','leases','photos','documents','deals','email_outbox',
    'automation_log','marketing_objections','app_users'
  ] loop
    execute format('drop policy if exists %I_rw on %I;', t, t);
    execute format(
      'create policy %I_rw on %I for all to authenticated using (true) with check (true);',
      t, t
    );
  end loop;
end $$;

-- notes: append only. select and insert for authenticated, no update or delete.
drop policy if exists notes_select on notes;
drop policy if exists notes_insert on notes;
create policy notes_select on notes for select to authenticated using (true);
create policy notes_insert on notes for insert to authenticated with check (true);
