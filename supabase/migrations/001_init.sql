-- Family Secret Santa — document-style storage (free-tier friendly)

create table if not exists ss_events (
  id text primary key,
  organizer_token text unique not null,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists ss_tokens (
  token text primary key,
  event_id text not null references ss_events(id) on delete cascade,
  role text not null check (role in ('organizer', 'participant')),
  participant_id text
);

create index if not exists ss_tokens_event_id_idx on ss_tokens(event_id);

alter table ss_events enable row level security;
alter table ss_tokens enable row level security;

-- Table privileges are required in addition to RLS policies.
grant select, insert, update, delete on table public.ss_events to anon, authenticated;
grant select, insert, update, delete on table public.ss_tokens to anon, authenticated;

-- Family app: access is gated by unguessable invite tokens in the URL.
-- Tighten later with auth if you open this beyond one family.
drop policy if exists "ss_events_all" on ss_events;
drop policy if exists "ss_tokens_all" on ss_tokens;

create policy "ss_events_all" on ss_events
  for all using (true) with check (true);

create policy "ss_tokens_all" on ss_tokens
  for all using (true) with check (true);
