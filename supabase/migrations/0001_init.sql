-- Οργάνωση Έργων: database schema, access rules and realtime.
-- Run once in Supabase → SQL Editor (or `supabase db push`).


-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.projects (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  client      text,
  location    text,
  start_date  date,
  end_date    date,
  budget      numeric,
  notes       text,
  created_by  uuid not null default auth.uid() references auth.users(id),
  created_at  timestamptz not null default now()
);

-- Who can open a project. owner: everything; editor: change data; viewer: read and comment.
create table public.project_members (
  project_id  uuid not null references public.projects(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  role        text not null check (role in ('owner','editor','viewer')),
  email       text,
  name        text,
  created_at  timestamptz not null default now(),
  primary key (project_id, user_id)
);

-- Invitations by email. They become memberships when that person signs in.
create table public.project_invites (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects(id) on delete cascade,
  email       text not null,
  role        text not null check (role in ('editor','viewer')),
  created_at  timestamptz not null default now(),
  unique (project_id, email)
);

create table public.tasks (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects(id) on delete cascade,
  title       text not null,
  area        text,
  category    text,
  qty         numeric,
  unit        text,
  labour      numeric,              -- labour price per unit (€)
  assignee    text,                 -- name of the person responsible
  status      text not null default 'todo' check (status in ('todo','doing','blocked','done')),
  progress    int  not null default 0 check (progress between 0 and 100),
  start_date  date,
  due_date    date,
  notes       text,
  catalog_key text,
  created_at  timestamptz not null default now()
);

create table public.items (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects(id) on delete cascade,
  task_id     uuid references public.tasks(id) on delete set null,
  name        text not null,
  category    text,
  qty         numeric,
  unit        text,
  unit_price  numeric,
  supplier    text,
  installer   text,
  order_by    date,
  delivery    date,
  install     date,
  status      text not null default 'to_order' check (status in ('to_order','ordered','delivered','installed')),
  notes       text,
  created_at  timestamptz not null default now()
);

create table public.meetings (
  id             uuid primary key default gen_random_uuid(),
  project_id     uuid not null references public.projects(id) on delete cascade,
  title          text not null,
  date           date not null,
  time           text,
  duration       int default 60,
  location       text,
  notes          text,
  gcal_event_id  text,
  gcal_link      text,
  created_at     timestamptz not null default now()
);

create table public.comments (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects(id) on delete cascade,
  task_id     uuid not null references public.tasks(id) on delete cascade,
  body        text not null check (char_length(body) <= 4000),
  author_id   uuid not null default auth.uid() references auth.users(id),
  author_name text,
  created_at  timestamptz not null default now()
);

-- Project directory (engineers, suppliers, subcontractors). Not the same as login access.
create table public.people (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects(id) on delete cascade,
  name        text not null,
  company     text,
  role        text,
  kind        text,
  email       text,
  phone       text,
  created_at  timestamptz not null default now()
);

create table public.budgets (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects(id) on delete cascade,
  category    text not null,
  amount      numeric not null default 0,
  created_at  timestamptz not null default now(),
  unique (project_id, category)
);

-- Each user's own prices for catalog jobs (remembered between projects).
create table public.price_overrides (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  work_key    text not null,
  labour      numeric,
  mats        jsonb not null default '{}'::jsonb,
  unique (user_id, work_key)
);

-- Each user's own jobs added to the catalog.
create table public.custom_works (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  area        text not null,
  sub         text not null,
  name        text not null,
  unit        text not null default 'τεμ.',
  labour      numeric not null default 0,
  mats        jsonb not null default '[]'::jsonb,
  created_at  timestamptz not null default now()
);

create index on public.tasks (project_id);
create index on public.items (project_id);
create index on public.items (task_id);
create index on public.meetings (project_id);
create index on public.comments (task_id);
create index on public.people (project_id);
create index on public.budgets (project_id);
create index on public.project_members (user_id);
create index on public.project_invites (lower(email));

-- ---------------------------------------------------------------------------
-- Helper functions (security definer so policies don't recurse)
-- ---------------------------------------------------------------------------

create or replace function public.project_role(p uuid)
returns text language sql stable security definer set search_path = public as $$
  select role from public.project_members where project_id = p and user_id = auth.uid()
$$;

create or replace function public.is_member(p uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.project_role(p) is not null
$$;

create or replace function public.can_edit(p uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.project_role(p) in ('owner','editor'), false)
$$;

create or replace function public.is_owner(p uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.project_role(p) = 'owner', false)
$$;

-- The creator of a project becomes its owner.
create or replace function public.add_owner_on_project()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.project_members (project_id, user_id, role, email, name)
  select new.id, u.id, 'owner', u.email,
         coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', split_part(u.email, '@', 1))
  from auth.users u where u.id = new.created_by
  on conflict do nothing;
  return new;
end $$;

create trigger projects_add_owner after insert on public.projects
for each row execute function public.add_owner_on_project();

-- Called by the app after sign-in: turns pending invites for this email into memberships.
create or replace function public.accept_invites()
returns int language plpgsql security definer set search_path = public as $$
declare
  me     uuid := auth.uid();
  mail   text := lower(coalesce(auth.jwt()->>'email', ''));
  nm     text;
  n      int;
begin
  if me is null or mail = '' then return 0; end if;
  select coalesce(raw_user_meta_data->>'full_name', raw_user_meta_data->>'name', split_part(email, '@', 1))
    into nm from auth.users where id = me;
  insert into public.project_members (project_id, user_id, role, email, name)
  select i.project_id, me, i.role, mail, nm
  from public.project_invites i where lower(i.email) = mail
  on conflict (project_id, user_id) do nothing;
  get diagnostics n = row_count;
  delete from public.project_invites where lower(email) = mail;
  return n;
end $$;

grant execute on function public.accept_invites() to authenticated;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.projects        enable row level security;
alter table public.project_members enable row level security;
alter table public.project_invites enable row level security;
alter table public.tasks           enable row level security;
alter table public.items           enable row level security;
alter table public.meetings        enable row level security;
alter table public.comments        enable row level security;
alter table public.people          enable row level security;
alter table public.budgets         enable row level security;
alter table public.price_overrides enable row level security;
alter table public.custom_works    enable row level security;

-- projects
create policy "members read projects"   on public.projects for select to authenticated using (public.is_member(id) or created_by = auth.uid());
create policy "anyone creates projects" on public.projects for insert to authenticated with check (created_by = auth.uid());
create policy "editors update projects" on public.projects for update to authenticated using (public.can_edit(id));
create policy "owners delete projects"  on public.projects for delete to authenticated using (public.is_owner(id));

-- members and invites: owners manage, members can see who is in
create policy "members read members"   on public.project_members for select to authenticated using (public.is_member(project_id));
create policy "owners add members"     on public.project_members for insert to authenticated with check (public.is_owner(project_id));
create policy "owners change members"  on public.project_members for update to authenticated using (public.is_owner(project_id));
create policy "owners remove members"  on public.project_members for delete to authenticated using (public.is_owner(project_id) or user_id = auth.uid());

create policy "owners read invites"    on public.project_invites for select to authenticated using (public.is_owner(project_id));
create policy "owners create invites"  on public.project_invites for insert to authenticated with check (public.is_owner(project_id));
create policy "owners delete invites"  on public.project_invites for delete to authenticated using (public.is_owner(project_id));

-- project data: members read, editors write
do $$
declare t text;
begin
  foreach t in array array['tasks','items','meetings','people','budgets'] loop
    execute format('create policy "members read %1$s" on public.%1$I for select to authenticated using (public.is_member(project_id))', t);
    execute format('create policy "editors insert %1$s" on public.%1$I for insert to authenticated with check (public.can_edit(project_id))', t);
    execute format('create policy "editors update %1$s" on public.%1$I for update to authenticated using (public.can_edit(project_id))', t);
    execute format('create policy "editors delete %1$s" on public.%1$I for delete to authenticated using (public.can_edit(project_id))', t);
  end loop;
end $$;

-- comments: every member (viewers too, e.g. external partners) can comment; authors and editors can delete
create policy "members read comments"  on public.comments for select to authenticated using (public.is_member(project_id));
create policy "members add comments"   on public.comments for insert to authenticated with check (public.is_member(project_id) and author_id = auth.uid());
create policy "delete own comments"    on public.comments for delete to authenticated using (author_id = auth.uid() or public.can_edit(project_id));

-- per-user catalog data
create policy "own prices"       on public.price_overrides for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own custom works" on public.custom_works    for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Realtime (live updates between users; RLS still applies)
-- ---------------------------------------------------------------------------

alter publication supabase_realtime add table
  public.projects, public.project_members, public.project_invites, public.tasks, public.items,
  public.meetings, public.comments, public.people, public.budgets, public.price_overrides, public.custom_works;

-- send the full old row on delete/update so clients can remove it
alter table public.projects        replica identity full;
alter table public.project_members replica identity full;
alter table public.project_invites replica identity full;
alter table public.tasks           replica identity full;
alter table public.items           replica identity full;
alter table public.meetings        replica identity full;
alter table public.comments        replica identity full;
alter table public.people          replica identity full;
alter table public.budgets         replica identity full;
alter table public.price_overrides replica identity full;
alter table public.custom_works    replica identity full;
