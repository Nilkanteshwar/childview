create extension if not exists "pgcrypto";

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  password_hash text not null,
  role text check (role in ('parent', 'child')) not null,
  created_at timestamp with time zone default now()
);

create table if not exists pairing_codes (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  parent_id uuid references users(id) on delete cascade,
  expires_at timestamp with time zone not null,
  used boolean default false,
  created_at timestamp with time zone default now()
);

create table if not exists devices (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references users(id) on delete cascade,
  child_id uuid references users(id) on delete set null,
  name text not null,
  platform text default 'android',
  status text default 'online',
  last_seen timestamp with time zone,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

create table if not exists locations (
  id uuid primary key default gen_random_uuid(),
  device_id uuid references devices(id) on delete cascade,
  lat numeric,
  lng numeric,
  ts timestamp with time zone default now(),
  created_at timestamp with time zone default now()
);

create table if not exists commands (
  id uuid primary key default gen_random_uuid(),
  device_id uuid references devices(id) on delete cascade,
  command text not null,
  payload jsonb,
  status text default 'pending',
  created_at timestamp with time zone default now()
);

create table if not exists app_usage (
  id uuid primary key default gen_random_uuid(),
  device_id uuid references devices(id) on delete cascade,
  package_name text not null,
  minutes numeric default 0,
  created_at timestamp with time zone default now()
);

create or replace function update_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger devices_updated_at
before update on devices
for each row execute function update_updated_at();
