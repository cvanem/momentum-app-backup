
-- Auto-generated DDL for momentum-app
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  -- profile fields are managed by Clerk; no local display_name/avatar_url columns
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS cohorts (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  duration TEXT,
  cadence TEXT,
  start_date TIMESTAMPTZ,
  creator_id TEXT REFERENCES users(id),
  required_proof_type TEXT,
  join_code TEXT,
  team_goal INTEGER,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS cohort_members (
  id SERIAL PRIMARY KEY,
  cohort_id TEXT REFERENCES cohorts(id),
  user_id TEXT REFERENCES users(id),
  joined_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS checkins (
  id TEXT PRIMARY KEY,
  cohort_id TEXT REFERENCES cohorts(id),
  user_id TEXT REFERENCES users(id),
  timestamp TIMESTAMPTZ,
  proof_type TEXT,
  proof_value TEXT,
  note TEXT,
  period_key TEXT
);

CREATE INDEX IF NOT EXISTS idx_checkins_cohort ON checkins(cohort_id);
CREATE INDEX IF NOT EXISTS idx_checkins_period ON checkins(period_key);
CREATE INDEX IF NOT EXISTS idx_cohort_members_cohort ON cohort_members(cohort_id);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_cohorts_join_code ON cohorts(join_code);
