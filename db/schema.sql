create table if not exists users(
  id uuid primary key default gen_random_uuid(),
  email text unique, password_hash text,
  diet text not null check (diet in ('veg','jain','eggetarian','nonveg')),
  allergens text[] not null default '{}',
  city text not null, address text not null,
  lat double precision not null, lng double precision not null,
  budget int not null default 500);
-- only the hash of a token is stored
create table if not exists tokens(
  token_hash text primary key,
  user_id uuid not null references users on delete cascade,
  expires_at timestamptz not null);
create table if not exists restaurants(
  id text primary key, name text, city text, cuisine text, description text,
  lat double precision, lng double precision, rating real,
  open_hours text, is_open boolean, price_band int);
create table if not exists dishes(
  id text primary key, restaurant_id text references restaurants,
  name text, veg_type text, jain_friendly boolean, spice_level int,
  allergens text[], price int, prep_minutes int, rating real);
create index if not exists dishes_restaurant on dishes(restaurant_id);
create table if not exists cart_items(
  user_id uuid references users on delete cascade,
  dish_id text references dishes,
  qty int not null check (qty between 1 and 50),
  primary key(user_id, dish_id));
create table if not exists previews(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users on delete cascade,
  cart_hash text not null, total int not null, address text not null,
  expires_at timestamptz not null, used_at timestamptz);
-- status is computed from placed_at, so no background worker is needed
create table if not exists orders(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users on delete cascade,
  restaurant_id text references restaurants,
  items jsonb not null, total int not null, address text not null,
  placed_at timestamptz not null default now(), cancelled_at timestamptz);
