-- GGV Academy — Synthetic Pitch Demo Seed
-- Demo password for ALL accounts: demo1234
-- Stored as sha256('ggv-demo:' || password) hex for zero-dependency demo login.

BEGIN;

-- 1. Demo users (fixed UUIDs so resets & pitch tabs stay predictable)
INSERT INTO users (id, email, full_name, password_hash, roles, class_names) VALUES
  ('11111111-1111-1111-1111-111111111101', 'head@demo.ggv',           'Mrs Hannah Clarke',  encode(sha256('ggv-demo:demo1234'::bytea), 'hex'), ARRAY['headteacher'],                    ARRAY['4B','1A']),
  ('11111111-1111-1111-1111-111111111102', 'deputy@demo.ggv',         'Mr Daniel Osei',     encode(sha256('ggv-demo:demo1234'::bytea), 'hex'), ARRAY['deputy_head'],                    ARRAY['4B','1A']),
  ('11111111-1111-1111-1111-111111111103', 'teacher@demo.ggv',        'Ms Sofia Alvarez',   encode(sha256('ggv-demo:demo1234'::bytea), 'hex'), ARRAY['classroom_teacher'],              ARRAY['4B']),
  ('11111111-1111-1111-1111-111111111104', 'teacher.parent@demo.ggv', 'Mr Thomas Nguyen',   encode(sha256('ggv-demo:demo1234'::bytea), 'hex'), ARRAY['classroom_teacher', 'parent'],    ARRAY['4B']),
  ('11111111-1111-1111-1111-111111111105', 'parent.a@demo.ggv',       'Mrs S. Patel',       encode(sha256('ggv-demo:demo1234'::bytea), 'hex'), ARRAY['parent'],                         ARRAY[]::text[]),
  ('11111111-1111-1111-1111-111111111106', 'parent.b@demo.ggv',       'Mr J. Carter',       encode(sha256('ggv-demo:demo1234'::bytea), 'hex'), ARRAY['parent'],                         ARRAY[]::text[]),
  ('11111111-1111-1111-1111-111111111107', 'governor@demo.ggv',       'Dr Amina Okafor',    encode(sha256('ggv-demo:demo1234'::bytea), 'hex'), ARRAY['governing_board'],                ARRAY[]::text[]);

-- 2. Synthetic pupils (8 in 4B, 4 in 1A)
INSERT INTO pupils (id, full_name, class_name, year_group, phase) VALUES
  ('22222222-2222-2222-2222-222222222201', 'Amelia Patel',   '4B', 'Year 4', 'KS2'),
  ('22222222-2222-2222-2222-222222222202', 'Leo Carter',     '4B', 'Year 4', 'KS2'),
  ('22222222-2222-2222-2222-222222222203', 'Maya Brooks',    '4B', 'Year 4', 'KS2'),
  ('22222222-2222-2222-2222-222222222204', 'Oliver Grant',   '4B', 'Year 4', 'KS2'),
  ('22222222-2222-2222-2222-222222222205', 'Zara Ahmed',     '4B', 'Year 4', 'KS2'),
  ('22222222-2222-2222-2222-222222222206', 'Ethan Hughes',   '4B', 'Year 4', 'KS2'),
  ('22222222-2222-2222-2222-222222222207', 'Chloe Foster',   '4B', 'Year 4', 'KS2'),
  ('22222222-2222-2222-2222-222222222208', 'Lucas Bennett',  '4B', 'Year 4', 'KS2'),
  ('22222222-2222-2222-2222-222222222209', 'Noah Patel',     '1A', 'Year 1', 'KS1'),
  ('22222222-2222-2222-2222-222222222210', 'Isla Turner',    '1A', 'Year 1', 'KS1'),
  ('22222222-2222-2222-2222-222222222211', 'Theo Morgan',    '1A', 'Year 1', 'KS1'),
  ('22222222-2222-2222-2222-222222222212', 'Ruby Evans',     '1A', 'Year 1', 'KS1');

-- 3. Guardian links (cross-child isolation + multi-child + multi-role teacher/parent)
INSERT INTO pupil_guardians (pupil_id, guardian_id) VALUES
  ('22222222-2222-2222-2222-222222222201', '11111111-1111-1111-1111-111111111105'), -- Amelia -> Parent A
  ('22222222-2222-2222-2222-222222222209', '11111111-1111-1111-1111-111111111105'), -- Noah   -> Parent A
  ('22222222-2222-2222-2222-222222222202', '11111111-1111-1111-1111-111111111106'), -- Leo    -> Parent B
  ('22222222-2222-2222-2222-222222222203', '11111111-1111-1111-1111-111111111104'); -- Maya   -> Teacher+Parent

-- 4. Today's attendance (1A done, 4B pre-filled as present so teacher can tweak live)
INSERT INTO attendance (pupil_id, register_date, status, recorded_by) VALUES
  ('22222222-2222-2222-2222-222222222201', CURRENT_DATE, 'present', '11111111-1111-1111-1111-111111111103'),
  ('22222222-2222-2222-2222-222222222202', CURRENT_DATE, 'late',    '11111111-1111-1111-1111-111111111103'),
  ('22222222-2222-2222-2222-222222222203', CURRENT_DATE, 'present', '11111111-1111-1111-1111-111111111103'),
  ('22222222-2222-2222-2222-222222222204', CURRENT_DATE, 'present', '11111111-1111-1111-1111-111111111103'),
  ('22222222-2222-2222-2222-222222222205', CURRENT_DATE, 'absent',  '11111111-1111-1111-1111-111111111103'),
  ('22222222-2222-2222-2222-222222222206', CURRENT_DATE, 'present', '11111111-1111-1111-1111-111111111103'),
  ('22222222-2222-2222-2222-222222222207', CURRENT_DATE, 'present', '11111111-1111-1111-1111-111111111103'),
  ('22222222-2222-2222-2222-222222222208', CURRENT_DATE, 'present', '11111111-1111-1111-1111-111111111103'),
  ('22222222-2222-2222-2222-222222222209', CURRENT_DATE, 'present', '11111111-1111-1111-1111-111111111103'),
  ('22222222-2222-2222-2222-222222222210', CURRENT_DATE, 'present', '11111111-1111-1111-1111-111111111103'),
  ('22222222-2222-2222-2222-222222222211', CURRENT_DATE, 'present', '11111111-1111-1111-1111-111111111103'),
  ('22222222-2222-2222-2222-222222222212', CURRENT_DATE, 'present', '11111111-1111-1111-1111-111111111103');

-- 5. Assessments: 1 already published (visible to parents), 1 draft (for live pitch workflow)
INSERT INTO assessments (id, title, subject, class_name, status, created_by, locked_by, published_by) VALUES
  ('33333333-3333-3333-3333-333333333301', 'KS2 Reading — Autumn Check', 'Reading', '4B', 'published',
   '11111111-1111-1111-1111-111111111103',
   '11111111-1111-1111-1111-111111111102',
   '11111111-1111-1111-1111-111111111101'),
  ('33333333-3333-3333-3333-333333333302', 'KS2 Maths — Autumn Check',   'Maths',   '4B', 'draft',
   '11111111-1111-1111-1111-111111111103',
   NULL,
   NULL);

-- 6. Results for published Reading assessment (visible to parents immediately)
INSERT INTO results (assessment_id, pupil_id, grade, comment, status, recorded_by, locked_by, published_by) VALUES
  ('33333333-3333-3333-3333-333333333301', '22222222-2222-2222-2222-222222222201', 'Greater Depth', 'Strong inference skills.',       'published', '11111111-1111-1111-1111-111111111103', '11111111-1111-1111-1111-111111111102', '11111111-1111-1111-1111-111111111101'),
  ('33333333-3333-3333-3333-333333333301', '22222222-2222-2222-2222-222222222202', 'Expected',      'Steady fluency progress.',       'published', '11111111-1111-1111-1111-111111111103', '11111111-1111-1111-1111-111111111102', '11111111-1111-1111-1111-111111111101'),
  ('33333333-3333-3333-3333-333333333301', '22222222-2222-2222-2222-222222222203', 'Expected',      'Confident reading aloud.',       'published', '11111111-1111-1111-1111-111111111103', '11111111-1111-1111-1111-111111111102', '11111111-1111-1111-1111-111111111101'),
  ('33333333-3333-3333-3333-333333333301', '22222222-2222-2222-2222-222222222204', 'Emerging',      'Building vocabulary daily.',     'published', '11111111-1111-1111-1111-111111111103', '11111111-1111-1111-1111-111111111102', '11111111-1111-1111-1111-111111111101'),
  ('33333333-3333-3333-3333-333333333301', '22222222-2222-2222-2222-222222222205', 'Expected',      'Good comprehension answers.',    'published', '11111111-1111-1111-1111-111111111103', '11111111-1111-1111-1111-111111111102', '11111111-1111-1111-1111-111111111101'),
  ('33333333-3333-3333-3333-333333333301', '22222222-2222-2222-2222-222222222206', 'Greater Depth', 'Excellent written responses.',   'published', '11111111-1111-1111-1111-111111111103', '11111111-1111-1111-1111-111111111102', '11111111-1111-1111-1111-111111111101'),
  ('33333333-3333-3333-3333-333333333301', '22222222-2222-2222-2222-222222222207', 'Expected',      'Consistent home reading.',       'published', '11111111-1111-1111-1111-111111111103', '11111111-1111-1111-1111-111111111102', '11111111-1111-1111-1111-111111111101'),
  ('33333333-3333-3333-3333-333333333301', '22222222-2222-2222-2222-222222222208', 'Emerging',      'Extra phonics support helping.', 'published', '11111111-1111-1111-1111-111111111103', '11111111-1111-1111-1111-111111111102', '11111111-1111-1111-1111-111111111101');

-- 7. Results for draft Maths assessment (HIDDEN from parents until Headteacher publishes)
INSERT INTO results (assessment_id, pupil_id, grade, comment, status, recorded_by) VALUES
  ('33333333-3333-3333-3333-333333333302', '22222222-2222-2222-2222-222222222201', 'Expected',      'Draft: strong fractions work.',  'draft', '11111111-1111-1111-1111-111111111103'),
  ('33333333-3333-3333-3333-333333333302', '22222222-2222-2222-2222-222222222202', 'Emerging',      'Draft: practice times tables.',  'draft', '11111111-1111-1111-1111-111111111103'),
  ('33333333-3333-3333-3333-333333333302', '22222222-2222-2222-2222-222222222203', 'Greater Depth', 'Draft: great problem solving.',  'draft', '11111111-1111-1111-1111-111111111103'),
  ('33333333-3333-3333-3333-333333333302', '22222222-2222-2222-2222-222222222204', 'Expected',      'Draft: good arithmetic speed.',  'draft', '11111111-1111-1111-1111-111111111103'),
  ('33333333-3333-3333-3333-333333333302', '22222222-2222-2222-2222-222222222205', 'Expected',      'Draft: solid place value.',      'draft', '11111111-1111-1111-1111-111111111103'),
  ('33333333-3333-3333-3333-333333333302', '22222222-2222-2222-2222-222222222206', 'Expected',      'Draft: accurate column method.', 'draft', '11111111-1111-1111-1111-111111111103'),
  ('33333333-3333-3333-3333-333333333302', '22222222-2222-2222-2222-222222222207', 'Greater Depth', 'Draft: excels in reasoning.',    'draft', '11111111-1111-1111-1111-111111111103'),
  ('33333333-3333-3333-3333-333333333302', '22222222-2222-2222-2222-222222222208', 'Emerging',      'Draft: needs number bonds.',     'draft', '11111111-1111-1111-1111-111111111103');

-- 8. Initial audit entry
INSERT INTO audit_logs (actor_email, actor_roles, action, detail) VALUES
  ('system@demo.ggv', ARRAY['system'], 'demo.reset', 'Loaded synthetic pitch seed (7 users, 12 pupils, 2 assessments).');

COMMIT;
