-- Run this SQL in your Supabase project's SQL Editor to enable multi-user shared budgets with roles.

create table if not exists public.budgets (
  id text primary key,
  name text not null,
  type text not null check (type in ('shared', 'personal')),
  invite_code text unique not null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.budget_members (
  budget_id text references public.budgets(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  email text not null,
  display_name text not null,
  role text not null check (role in ('owner', 'editor', 'viewer')),
  avatar_color text not null default '#38bdf8',
  joined_at timestamptz not null default now(),
  primary key (budget_id, user_id)
);

create table if not exists public.categories (
  id text primary key,
  budget_id text references public.budgets(id) on delete cascade not null,
  name text not null,
  color text not null,
  type text not null check (type in ('expense', 'income')),
  monthly_budget numeric not null default 0,
  keywords text[] not null default '{}',
  updated_at timestamptz not null default now()
);

create table if not exists public.transactions (
  id text primary key,
  budget_id text references public.budgets(id) on delete cascade not null,
  date date not null,
  description text not null,
  amount numeric not null,
  type text not null check (type in ('expense', 'income')),
  category_id text not null,
  account_name text not null default 'Checking',
  added_by_user_id uuid references auth.users(id) on delete set null,
  added_by_name text not null default 'Member',
  import_hash text,
  created_at timestamptz not null default now()
);

create index if not exists idx_transactions_budget_date on public.transactions(budget_id, date desc);
create index if not exists idx_budget_members_user on public.budget_members(user_id);

-- Helper: return the current user's role in a budget (or null if not a member)
create or replace function public.user_budget_role(target_budget_id text)
returns text
language sql
security definer
stable
as $$
  select role from public.budget_members
  where budget_id = target_budget_id and user_id = auth.uid()
  limit 1;
$$;

-- RPC: join a shared budget using its invite code
create or replace function public.join_budget_by_code(code text, member_name text default null)
returns text
language plpgsql
security definer
as $$
declare
  found_budget_id text;
  user_email text;
begin
  select id into found_budget_id from public.budgets where invite_code = upper(trim(code)) limit 1;
  if found_budget_id is null then
    raise exception 'Invalid invite code';
  end if;

  select email into user_email from auth.users where id = auth.uid();

  insert into public.budget_members (budget_id, user_id, email, display_name, role)
  values (
    found_budget_id,
    auth.uid(),
    coalesce(user_email, 'member@example.com'),
    coalesce(nullif(trim(member_name), ''), split_part(coalesce(user_email, 'Member'), '@', 1)),
    'editor'
  )
  on conflict (budget_id, user_id) do nothing;

  return found_budget_id;
end;
$$;

alter table public.budgets enable row level security;
alter table public.budget_members enable row level security;
alter table public.categories enable row level security;
alter table public.transactions enable row level security;

-- Budgets policies
create policy "Members can view budgets"
  on public.budgets for select
  using (public.user_budget_role(id) is not null or created_by = auth.uid());

create policy "Authenticated users can create budgets"
  on public.budgets for insert
  with check (auth.uid() is not null);

create policy "Owners can update or delete budgets"
  on public.budgets for update
  using (public.user_budget_role(id) = 'owner');

create policy "Owners can delete budgets"
  on public.budgets for delete
  using (public.user_budget_role(id) = 'owner');

-- Budget members policies
create policy "Members can view budget roster"
  on public.budget_members for select
  using (public.user_budget_role(budget_id) is not null);

create policy "Owners or self-creator can insert members"
  on public.budget_members for insert
  with check (
    public.user_budget_role(budget_id) = 'owner'
    or (user_id = auth.uid() and exists (select 1 from public.budgets b where b.id = budget_id and b.created_by = auth.uid()))
  );

create policy "Owners can update member roles"
  on public.budget_members for update
  using (public.user_budget_role(budget_id) = 'owner');

create policy "Owners can remove members or members can leave"
  on public.budget_members for delete
  using (public.user_budget_role(budget_id) = 'owner' or user_id = auth.uid());

-- Categories policies (Owner & Editor can write; Viewer can read)
create policy "Members can view categories"
  on public.categories for select
  using (public.user_budget_role(budget_id) is not null);

create policy "Editors and owners can manage categories"
  on public.categories for all
  using (public.user_budget_role(budget_id) in ('owner', 'editor'))
  with check (public.user_budget_role(budget_id) in ('owner', 'editor'));

-- Transactions policies (Owner & Editor can write; Viewer can read)
create policy "Members can view transactions"
  on public.transactions for select
  using (public.user_budget_role(budget_id) is not null);

create policy "Editors and owners can manage transactions"
  on public.transactions for all
  using (public.user_budget_role(budget_id) in ('owner', 'editor'))
  with check (public.user_budget_role(budget_id) in ('owner', 'editor'));

-- Inventory items (Pantry / Fridge / Freezer)
create table if not exists public.inventory_items (
  id text primary key,
  budget_id text references public.budgets(id) on delete cascade not null,
  name text not null,
  quantity numeric not null default 1,
  unit text not null default 'pcs',
  location text not null check (location in ('pantry', 'fridge', 'freezer')),
  expires_on date,
  low_stock_threshold numeric not null default 1,
  updated_by_name text not null default 'Member',
  updated_at timestamptz not null default now()
);

create index if not exists idx_inventory_budget on public.inventory_items(budget_id);

alter table public.inventory_items enable row level security;

create policy "Members can view inventory"
  on public.inventory_items for select
  using (public.user_budget_role(budget_id) is not null);

create policy "Editors and owners can manage inventory"
  on public.inventory_items for all
  using (public.user_budget_role(budget_id) in ('owner', 'editor'))
  with check (public.user_budget_role(budget_id) in ('owner', 'editor'));

-- Planned meals
create table if not exists public.planned_meals (
  id text primary key,
  budget_id text references public.budgets(id) on delete cascade not null,
  date date not null,
  slot text not null check (slot in ('breakfast', 'lunch', 'dinner', 'snack')),
  title text not null,
  ingredients text[] not null default '{}',
  notes text,
  planned_by_name text not null default 'Member',
  updated_at timestamptz not null default now()
);

create index if not exists idx_planned_meals_budget_date on public.planned_meals(budget_id, date);

alter table public.planned_meals enable row level security;

create policy "Members can view planned meals"
  on public.planned_meals for select
  using (public.user_budget_role(budget_id) is not null);

create policy "Editors and owners can manage planned meals"
  on public.planned_meals for all
  using (public.user_budget_role(budget_id) in ('owner', 'editor'))
  with check (public.user_budget_role(budget_id) in ('owner', 'editor'));

-- Plaid bank connections (accessed server-side via SUPABASE_SERVICE_ROLE_KEY so access_token stays private)
create table if not exists public.plaid_items (
  id text primary key, -- Plaid item_id
  budget_id text references public.budgets(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  owner_name text not null default 'Member',
  institution_name text not null default 'Connected Bank',
  access_token text not null,
  sync_cursor text,
  last_synced_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_plaid_items_budget on public.plaid_items(budget_id);

alter table public.plaid_items enable row level security;

-- Ensure API roles can access public schema tables, sequences, and RPC functions (RLS still enforces row-level access)
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to anon, authenticated, service_role;
grant all on all sequences in schema public to anon, authenticated, service_role;
grant execute on all functions in schema public to anon, authenticated, service_role;
