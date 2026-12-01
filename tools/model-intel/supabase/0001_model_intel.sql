-- Model Intelligence Observatory: normalized store.
-- One isolated schema. Row level security is on with no policies, so only the
-- service role reads or writes; nothing here is exposed through the public API.
create schema if not exists model_intel;

create table if not exists model_intel.ingest_runs (
  run_id text primary key,
  started_at timestamptz not null,
  finished_at timestamptz,
  mode text not null,
  summary jsonb not null default '{}'::jsonb
);

-- One row per upstream response: where it came from, when, under what licence, and the hash of the raw bytes in R2.
create table if not exists model_intel.evidence (
  run_id text not null references model_intel.ingest_runs (run_id) on delete cascade,
  label text not null,
  source text not null,
  url text not null,
  status text not null check (status in ('ok', 'blocked', 'failed')),
  http_status integer,
  fetched_at timestamptz,
  source_as_of text,
  bytes bigint,
  sha256 text,
  r2_key text,
  license text,
  citation text,
  methodology text,
  reason text,
  primary key (run_id, label)
);

create table if not exists model_intel.models (
  snapshot_date date not null,
  model_id text not null,
  family_key text not null,
  vendor text,
  variant text,
  released_at timestamptz,
  context_length bigint,
  input_usd_per_mtok numeric,
  output_usd_per_mtok numeric,
  cache_read_usd_per_mtok numeric,
  supports_tools boolean not null default false,
  is_free boolean not null default false,
  primary key (snapshot_date, model_id)
);
create index if not exists models_family_idx on model_intel.models (family_key, snapshot_date desc);

create table if not exists model_intel.price_events (
  id bigint generated always as identity primary key,
  event_date date not null,
  model_id text not null,
  family_key text not null,
  event text not null check (event in ('listed', 'changed', 'delisted')),
  changed text[],
  before jsonb,
  after jsonb
);
create index if not exists price_events_model_idx on model_intel.price_events (model_id, event_date desc);

-- OpenRouter rankings-daily. CC BY 4.0: cite "Source: OpenRouter (openrouter.ai/rankings), as of <as_of>."
create table if not exists model_intel.rankings_daily (
  day date not null,
  model_permaslug text not null,
  family_key text not null,
  total_tokens numeric not null,
  as_of timestamptz,
  primary key (day, model_permaslug)
);

create table if not exists model_intel.task_classifications (
  as_of date not null,
  tag text not null,
  display_name text,
  macro_category text,
  usage_share numeric,
  token_share numeric,
  top_models jsonb,
  primary key (as_of, tag)
);

-- A proposal is never applied by the observatory. decided_by is a person.
create table if not exists model_intel.route_proposals (
  run_id text not null references model_intel.ingest_runs (run_id) on delete cascade,
  kind text not null,
  model_id text not null,
  matrix_row text,
  summary text not null,
  evidence text not null,
  gate text not null,
  status text not null default 'proposed' check (status in ('proposed', 'approved', 'rejected', 'superseded')),
  decided_by text,
  decided_at timestamptz,
  primary key (run_id, kind, model_id)
);

alter table model_intel.ingest_runs enable row level security;
alter table model_intel.evidence enable row level security;
alter table model_intel.models enable row level security;
alter table model_intel.price_events enable row level security;
alter table model_intel.rankings_daily enable row level security;
alter table model_intel.task_classifications enable row level security;
alter table model_intel.route_proposals enable row level security;
