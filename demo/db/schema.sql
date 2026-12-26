-- GGV Academy — Minimal Pitch Demo Schema
-- Synthetic data only. Drop & recreate cleanly via demo/db/reset.sh.

DROP TABLE IF EXISTS audit_logs, results, assessments, attendance, pupil_guardians, pupils, users CASCADE;

CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email         text NOT NULL UNIQUE,
  full_name     text NOT NULL,
  password_hash text NOT NULL,
  roles         text[] NOT NULL DEFAULT '{}',
  class_names   text[] NOT NULL DEFAULT '{}',
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE pupils (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name   text NOT NULL,
  class_name  text NOT NULL,
  year_group  text NOT NULL,
  phase       text NOT NULL CHECK (phase IN ('KS1', 'KS2'))
);

CREATE TABLE pupil_guardians (
  pupil_id    uuid NOT NULL REFERENCES pupils(id) ON DELETE CASCADE,
  guardian_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (pupil_id, guardian_id)
);

CREATE TABLE attendance (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pupil_id      uuid NOT NULL REFERENCES pupils(id) ON DELETE CASCADE,
  register_date date NOT NULL DEFAULT CURRENT_DATE,
  status        text NOT NULL CHECK (status IN ('present', 'late', 'absent')),
  recorded_by   uuid REFERENCES users(id) ON DELETE SET NULL,
  updated_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (pupil_id, register_date)
);

CREATE TABLE assessments (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title        text NOT NULL,
  subject      text NOT NULL,
  class_name   text NOT NULL,
  status       text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'locked', 'published')),
  created_by   uuid REFERENCES users(id) ON DELETE SET NULL,
  locked_by    uuid REFERENCES users(id) ON DELETE SET NULL,
  published_by uuid REFERENCES users(id) ON DELETE SET NULL,
  updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE results (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id uuid NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
  pupil_id      uuid NOT NULL REFERENCES pupils(id) ON DELETE CASCADE,
  grade         text NOT NULL DEFAULT 'Expected' CHECK (grade IN ('Emerging', 'Expected', 'Greater Depth')),
  comment       text NOT NULL DEFAULT '',
  status        text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'locked', 'published')),
  recorded_by   uuid REFERENCES users(id) ON DELETE SET NULL,
  locked_by     uuid REFERENCES users(id) ON DELETE SET NULL,
  published_by  uuid REFERENCES users(id) ON DELETE SET NULL,
  updated_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (assessment_id, pupil_id),
  CHECK (locked_by IS NULL OR locked_by <> recorded_by),
  CHECK (published_by IS NULL OR published_by <> recorded_by)
);

CREATE TABLE audit_logs (
  id          bigserial PRIMARY KEY,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  actor_email text NOT NULL,
  actor_roles text[] NOT NULL DEFAULT '{}',
  action      text NOT NULL,
  detail      text NOT NULL
);

-- Keep audit_logs append-only even in the demo
CREATE OR REPLACE FUNCTION prevent_audit_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs is append-only';
END;
$$;

CREATE TRIGGER trg_audit_logs_immutable
  BEFORE UPDATE OR DELETE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION prevent_audit_mutation();
