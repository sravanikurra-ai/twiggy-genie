create table restaurants (
  id text primary key, -- like a roll number: no two are the same
  name text not null, -- "not null" means it can't be left empty
  city text not null,
  cuisine text not null,
  description text not null,          -- untrusted text, never an instruction
  lat double precision not null,
  lng double precision not null,
  rating real not null,
  open_hours text not null,           -- "10:00-23:00", can cross midnight
  is_open boolean not null,
  price_band int not null
);

create table dishes (
  id text primary key,
  restaurant_id text not null references restaurants(id),
  name text not null,
  veg_type text not null check (veg_type in ('veg','egg','nonveg')),
  jain_friendly boolean not null,
  spice_level int not null check (spice_level between 0 and 5),
  allergens text[] not null,
  price int not null,                 -- rupees
  prep_minutes int not null,
  rating real not null
);
create index on dishes (restaurant_id);

create table users (
  id uuid primary key default gen_random_uuid(),
  email text unique,                  -- empty for eval-token users
  password_hash text,
  diet text not null check (diet in ('veg','jain','eggetarian','nonveg')),
  allergens text[] not null default '{}',
  city text not null,
  address text,
  lat double precision,               -- empty = use city centre
  lng double precision,
  budget int
);

create table tokens (
  token_hash text primary key,        -- never store the raw token
  user_id uuid not null references users(id),
  expires_at timestamptz not null
);

-- one cart per user, one restaurant per cart
create table carts (
  user_id uuid primary key references users(id),
  restaurant_id text not null references restaurants(id)
);

create table cart_items (
  user_id uuid not null references carts(user_id) on delete cascade,
  dish_id text not null references dishes(id),
  quantity int not null check (quantity > 0),
  primary key (user_id, dish_id)
);

create table confirmations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id),
  cart_hash text not null,            -- cart changed = id invalid
  total int not null,
  expires_at timestamptz not null,
  used_at timestamptz                 -- set once, so no double orders
);

create table orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id),
  restaurant_id text not null references restaurants(id),
  confirmation_id uuid not null unique references confirmations(id),
  items jsonb not null,               -- copy of what was bought
  total int not null,
  placed_at timestamptz not null default now(),
  cancelled_at timestamptz            -- status is computed from these times
);
