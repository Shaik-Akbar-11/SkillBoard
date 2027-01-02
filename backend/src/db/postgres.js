import pg from 'pg';

const { Pool } = pg;

const SCHEMA_SQL = `
create table if not exists public.users (
  id text primary key,
  email text not null unique,
  roll_number text unique,
  branch text,
  full_name text not null,
  password_hash text not null,
  credential_version text not null,
  role text not null default 'STUDENT' check (role in ('STUDENT', 'HOD', 'DEPUTY_HOD', 'FACULTY', 'ADMIN')),
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'DISABLED')),
  created_at timestamptz not null default now()
);

create index if not exists idx_users_role on public.users (role);
create index if not exists idx_users_branch on public.users (branch);
create index if not exists idx_users_email_lower on public.users (lower(email));
create index if not exists idx_users_roll_upper on public.users (upper(roll_number)) where roll_number is not null;

create table if not exists public.refresh_tokens (
  id text primary key,
  user_id text not null references public.users (id) on delete cascade,
  token_hash text not null,
  credential_version text not null,
  expires_at timestamptz not null
);

create index if not exists idx_refresh_tokens_user_id on public.refresh_tokens (user_id);
create index if not exists idx_refresh_tokens_expires_at on public.refresh_tokens (expires_at);

create table if not exists public.student_profiles (
  user_id text primary key references public.users (id) on delete cascade,
  full_name text not null,
  email text not null,
  roll_number text,
  branch text,
  section text,
  year integer check (year is null or (year >= 1 and year <= 4)),
  semester integer check (semester is null or (semester >= 1 and semester <= 8)),
  cgpa double precision check (cgpa is null or (cgpa >= 0 and cgpa <= 10)),

  leetcode_handle text,
  codechef_handle text,
  codeforces_handle text,
  github_handle text,
  gfg_handle text,
  hackerrank_handle text,
  atcoder_handle text,
  codewars_handle text,
  neetcode_handle text,
  cses_handle text,
  exercism_handle text,
  kaggle_handle text,
  hackerearth_handle text,
  spoj_handle text,
  codingninjas_handle text,
  interviewbit_handle text,

  platform_stats jsonb not null default '{}'::jsonb,
  contests jsonb not null default '[]'::jsonb,

  total_problems_solved integer not null default 0,
  total_contests_attended integer not null default 0,
  consistency_streak integer not null default 0,
  skill_score double precision not null default 0,
  score_breakdown jsonb not null default '{}'::jsonb,

  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.student_profiles add column if not exists semester integer;
alter table public.student_profiles add column if not exists cgpa double precision;
alter table public.student_profiles add column if not exists codewars_handle text;
alter table public.student_profiles add column if not exists neetcode_handle text;
alter table public.student_profiles add column if not exists cses_handle text;
alter table public.student_profiles add column if not exists exercism_handle text;

do $$
begin
  if exists (select 1 from pg_constraint where conname = 'users_role_check') then
    alter table public.users drop constraint users_role_check;
  end if;
  alter table public.users add constraint users_role_check check (role in ('STUDENT', 'HOD', 'DEPUTY_HOD', 'FACULTY', 'ADMIN'));
exception when others then null;
end $$;

create index if not exists idx_student_profiles_roll_upper on public.student_profiles (upper(roll_number)) where roll_number is not null;
create index if not exists idx_student_profiles_branch_sec_score on public.student_profiles (branch, section, skill_score desc);

create table if not exists public.system_settings (
  id text primary key,
  default_student_password_hash text not null,
  grading_config jsonb,
  placement_criteria jsonb,
  branch_placement_criteria jsonb,
  updated_by text not null default 'system',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.system_settings add column if not exists grading_config jsonb;
alter table public.system_settings add column if not exists placement_criteria jsonb;
alter table public.system_settings add column if not exists branch_placement_criteria jsonb;

create table if not exists public.departments (
  code text primary key,
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.contact_requests (
  id text primary key,
  user_id text references public.users (id) on delete set null,
  roll_number text,
  full_name text not null,
  email text,
  branch text,
  section text,
  subject text not null,
  message text not null,
  category text not null default 'GENERAL',
  status text not null default 'OPEN' check (status in ('OPEN', 'IN_PROGRESS', 'RESOLVED')),
  admin_note text,
  resolved_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.contact_requests add column if not exists category text not null default 'GENERAL';

create index if not exists idx_contact_requests_status on public.contact_requests (status, created_at desc);
create index if not exists idx_contact_requests_branch on public.contact_requests (upper(branch));

create table if not exists public.weekly_snapshots (
  id text primary key,
  week_start date not null,
  user_id text not null references public.users (id) on delete cascade,
  roll_number text,
  branch text,
  section text,
  year integer,
  total_problems integer not null default 0,
  total_contests integer not null default 0,
  skill_score double precision not null default 0,
  lc_solved integer not null default 0,
  lc_contests integer not null default 0,
  gfg_solved integer not null default 0,
  gfg_contests integer not null default 0,
  cc_solved integer not null default 0,
  cc_contests integer not null default 0,
  cf_solved integer not null default 0,
  cf_contests integer not null default 0,
  hr_badges integer not null default 0,
  gh_contribs integer not null default 0,
  captured_at timestamptz not null default now(),
  unique (week_start, user_id)
);

create index if not exists idx_weekly_snapshots_week on public.weekly_snapshots (week_start desc);
create index if not exists idx_weekly_snapshots_user on public.weekly_snapshots (user_id, week_start desc);

create table if not exists public.student_projects (
  id text primary key,
  user_id text not null references public.users (id) on delete cascade,
  title text not null,
  summary text not null,
  tech_stack text[] not null default '{}'::text[],
  repo_url text,
  live_url text,
  team_size integer not null default 1 check (team_size >= 1 and team_size <= 20),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_student_projects_user_id on public.student_projects (user_id);
create index if not exists idx_student_projects_created_at on public.student_projects (created_at desc);

create table if not exists public.student_achievements (
  id text primary key,
  user_id text not null references public.users (id) on delete cascade,
  title text not null,
  category text not null check (category in ('HACKATHON_WIN', 'COMPETITION_WIN', 'PARTICIPATION', 'CERTIFICATION', 'AWARD')),
  organizer text,
  position text,
  achieved_on date,
  description text,
  proof_url text,
  certificate_pdf bytea,
  certificate_filename text,
  certificate_size integer,
  external_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.student_achievements add column if not exists certificate_pdf bytea;
alter table public.student_achievements add column if not exists certificate_filename text;
alter table public.student_achievements add column if not exists certificate_size integer;
alter table public.student_achievements add column if not exists external_key text;

create index if not exists idx_student_achievements_user_id on public.student_achievements (user_id);
create index if not exists idx_student_achievements_category on public.student_achievements (category);
create index if not exists idx_student_achievements_date on public.student_achievements (achieved_on desc nulls last, created_at desc);
create unique index if not exists idx_student_achievements_user_external_key on public.student_achievements (user_id, external_key) where external_key is not null;
`;

function resolveSsl(connectionString, sslOverride = '') {
  const flag = String(sslOverride || '').trim().toLowerCase();
  if (flag === 'false' || flag === '0' || flag === 'disable') return false;
  if (flag === 'true' || flag === '1' || flag === 'require') return { rejectUnauthorized: false };
  const lower = String(connectionString || '').toLowerCase();
  if (lower.includes('localhost') || lower.includes('127.0.0.1') || lower.includes('sslmode=disable')) {
    return false;
  }
  return { rejectUnauthorized: false };
}

let cachedPool = null;
let cachedHealth = 'DOWN';

export function createPostgresPool(connectionString, { sslOverride = '' } = {}) {
  if (!connectionString || !String(connectionString).trim()) {
    throw new Error('DATABASE_URL must be set to your Supabase/PostgreSQL connection string.');
  }
  const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
  const pool = new Pool({
    connectionString: String(connectionString).trim(),
    ssl: resolveSsl(connectionString, sslOverride),
    max: isServerless ? 3 : 6,
    idleTimeoutMillis: isServerless ? 10_000 : 30_000,
    connectionTimeoutMillis: 15_000,
  });
  pool.on('error', err => {
    cachedHealth = 'DOWN';
    console.error('[Postgres Pool Error]', err.message);
  });
  return pool;
}

export function getOrCreatePool(connectionString, options = {}) {
  if (!cachedPool) {
    cachedPool = createPostgresPool(connectionString, options);
  }
  return cachedPool;
}

async function isSchemaReady(pool) {
  const res = await pool.query(`
    select
      exists (select 1 from information_schema.columns where table_schema='public' and table_name='student_profiles' and column_name='semester') as has_sem,
      exists (select 1 from information_schema.columns where table_schema='public' and table_name='student_profiles' and column_name='cgpa') as has_cgpa,
      exists (select 1 from information_schema.columns where table_schema='public' and table_name='student_profiles' and column_name='codewars_handle') as has_cw,
      exists (select 1 from information_schema.columns where table_schema='public' and table_name='contact_requests' and column_name='category') as has_cat,
      exists (select 1 from information_schema.columns where table_schema='public' and table_name='system_settings' and column_name='grading_config') as has_gc,
      exists (select 1 from information_schema.columns where table_schema='public' and table_name='system_settings' and column_name='branch_placement_criteria') as has_bpc,
      exists (select 1 from information_schema.columns where table_schema='public' and table_name='student_achievements' and column_name='certificate_pdf') as has_pdf,
      exists (select 1 from information_schema.columns where table_schema='public' and table_name='student_achievements' and column_name='external_key') as has_ext_key,
      exists (select 1 from information_schema.tables where table_schema='public' and table_name='departments') as has_dept,
      exists (select 1 from information_schema.tables where table_schema='public' and table_name='weekly_snapshots') as has_wk
  `);
  const row = res.rows[0] || {};
  return Boolean(
    row.has_sem && row.has_cgpa && row.has_cw && row.has_cat && row.has_gc && row.has_bpc && row.has_pdf && row.has_ext_key && row.has_dept && row.has_wk
  );
}

export async function ensureSchema(pool) {
  await pool.query('select 1');
  cachedHealth = 'UP';
  try {
    if (await isSchemaReady(pool)) return;
  } catch {
    // Proceed to full SCHEMA_SQL check below
  }
  try {
    await pool.query(SCHEMA_SQL);
  } catch (err) {
    // Allow restricted DB roles when supabase/schema.sql has already been applied manually.
    if (err?.code === '42501') {
      await pool.query('select 1 from public.users limit 1');
      return;
    }
    throw err;
  }
}

export function getPostgresHealth() {
  return cachedHealth;
}

export async function refreshPostgresHealth(pool) {
  try {
    await pool.query('select 1');
    cachedHealth = 'UP';
  } catch {
    cachedHealth = 'DOWN';
  }
  return cachedHealth;
}

export async function closePostgresPool() {
  if (cachedPool) {
    await cachedPool.end();
    cachedPool = null;
    cachedHealth = 'DOWN';
  }
}
