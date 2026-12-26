-- GGV Academy — Synthetic Pitch Demo Seed (Phase 4)
-- 6 accounts (no Governing Board). Password for ALL accounts: demo1234

BEGIN;

-- 1. Demo users
INSERT INTO users (id, email, full_name, password_hash, roles, homeroom_class) VALUES
  ('11111111-1111-1111-1111-111111111101', 'head@demo.ggv',           'Mrs Hannah Clarke', encode(sha256('ggv-demo:demo1234'::bytea), 'hex'), ARRAY['headteacher'],                 NULL),
  ('11111111-1111-1111-1111-111111111102', 'deputy@demo.ggv',         'Mr Daniel Osei',    encode(sha256('ggv-demo:demo1234'::bytea), 'hex'), ARRAY['deputy_head'],                 NULL),
  ('11111111-1111-1111-1111-111111111103', 'teacher@demo.ggv',        'Ms Sofia Alvarez',  encode(sha256('ggv-demo:demo1234'::bytea), 'hex'), ARRAY['classroom_teacher'],           '4B'),
  ('11111111-1111-1111-1111-111111111104', 'teacher.parent@demo.ggv', 'Mr Thomas Nguyen',  encode(sha256('ggv-demo:demo1234'::bytea), 'hex'), ARRAY['classroom_teacher', 'parent'], '1A'),
  ('11111111-1111-1111-1111-111111111105', 'parent.a@demo.ggv',       'Mrs S. Patel',      encode(sha256('ggv-demo:demo1234'::bytea), 'hex'), ARRAY['parent'],                      NULL),
  ('11111111-1111-1111-1111-111111111106', 'parent.b@demo.ggv',       'Mr J. Carter',      encode(sha256('ggv-demo:demo1234'::bytea), 'hex'), ARRAY['parent'],                      NULL);

-- 2. Subject teaching assignments (one teacher can teach multiple subjects across classes!)
INSERT INTO teacher_assignments (teacher_id, class_name, subject) VALUES
  ('11111111-1111-1111-1111-111111111103', '4B', 'Reading'),
  ('11111111-1111-1111-1111-111111111103', '4B', 'Maths'),
  ('11111111-1111-1111-1111-111111111104', '4B', 'Science'),
  ('11111111-1111-1111-1111-111111111104', '1A', 'Maths');

-- 3. Synthetic pupils (8 in 4B, 4 in 1A)
INSERT INTO pupils (id, full_name, class_name, year_group, phase) VALUES
  ('22222222-2222-2222-2222-222222222201', 'Amelia Patel',  '4B', 'Year 4', 'KS2'),
  ('22222222-2222-2222-2222-222222222202', 'Leo Carter',    '4B', 'Year 4', 'KS2'),
  ('22222222-2222-2222-2222-222222222203', 'Maya Brooks',   '4B', 'Year 4', 'KS2'),
  ('22222222-2222-2222-2222-222222222204', 'Oliver Grant',  '4B', 'Year 4', 'KS2'),
  ('22222222-2222-2222-2222-222222222205', 'Zara Ahmed',    '4B', 'Year 4', 'KS2'),
  ('22222222-2222-2222-2222-222222222206', 'Ethan Hughes',  '4B', 'Year 4', 'KS2'),
  ('22222222-2222-2222-2222-222222222207', 'Chloe Foster',  '4B', 'Year 4', 'KS2'),
  ('22222222-2222-2222-2222-222222222208', 'Lucas Bennett', '4B', 'Year 4', 'KS2'),
  ('22222222-2222-2222-2222-222222222209', 'Noah Patel',    '1A', 'Year 1', 'KS1'),
  ('22222222-2222-2222-2222-222222222210', 'Isla Turner',   '1A', 'Year 1', 'KS1'),
  ('22222222-2222-2222-2222-222222222211', 'Theo Morgan',   '1A', 'Year 1', 'KS1'),
  ('22222222-2222-2222-2222-222222222212', 'Ruby Evans',    '1A', 'Year 1', 'KS1');

-- 4. Guardian links
INSERT INTO pupil_guardians (pupil_id, guardian_id) VALUES
  ('22222222-2222-2222-2222-222222222201', '11111111-1111-1111-1111-111111111105'), -- Amelia -> Parent A
  ('22222222-2222-2222-2222-222222222209', '11111111-1111-1111-1111-111111111105'), -- Noah   -> Parent A
  ('22222222-2222-2222-2222-222222222202', '11111111-1111-1111-1111-111111111106'), -- Leo    -> Parent B
  ('22222222-2222-2222-2222-222222222203', '11111111-1111-1111-1111-111111111104'); -- Maya   -> Teacher+Parent

-- 5. Today's attendance: 1A already taken (4/4). 4B intentionally UNMARKED so pitch shows live completion!
INSERT INTO attendance (pupil_id, register_date, status, recorded_by) VALUES
  ('22222222-2222-2222-2222-222222222209', CURRENT_DATE, 'present', '11111111-1111-1111-1111-111111111104'),
  ('22222222-2222-2222-2222-222222222210', CURRENT_DATE, 'present', '11111111-1111-1111-1111-111111111104'),
  ('22222222-2222-2222-2222-222222222211', CURRENT_DATE, 'late',    '11111111-1111-1111-1111-111111111104'),
  ('22222222-2222-2222-2222-222222222212', CURRENT_DATE, 'present', '11111111-1111-1111-1111-111111111104');

-- 6. Assessments (draft -> submitted -> published)
INSERT INTO assessments (id, title, subject, class_name, status, created_by, submitted_by, submitted_at, published_by, published_at) VALUES
  ('33333333-3333-3333-3333-333333333301', 'KS2 Reading — Autumn Check', 'Reading', '4B', 'published',
   '11111111-1111-1111-1111-111111111103',
   '11111111-1111-1111-1111-111111111103', now() - interval '2 hours',
   '11111111-1111-1111-1111-111111111101', now() - interval '1 hour'),
  ('33333333-3333-3333-3333-333333333302', 'KS2 Maths — Autumn Check',   'Maths',   '4B', 'draft',
   '11111111-1111-1111-1111-111111111103', NULL, NULL, NULL, NULL),
  ('33333333-3333-3333-3333-333333333303', 'KS2 Science — Unit 2 Quiz',  'Science', '4B', 'draft',
   '11111111-1111-1111-1111-111111111104', NULL, NULL, NULL, NULL);

-- 7. Published Reading results (4B)
INSERT INTO results (assessment_id, pupil_id, grade, comment, status, recorded_by, published_by) VALUES
  ('33333333-3333-3333-3333-333333333301', '22222222-2222-2222-2222-222222222201', 'Greater Depth', 'Strong inference skills.',       'published', '11111111-1111-1111-1111-111111111103', '11111111-1111-1111-1111-111111111101'),
  ('33333333-3333-3333-3333-333333333301', '22222222-2222-2222-2222-222222222202', 'Expected',      'Steady fluency progress.',       'published', '11111111-1111-1111-1111-111111111103', '11111111-1111-1111-1111-111111111101'),
  ('33333333-3333-3333-3333-333333333301', '22222222-2222-2222-2222-222222222203', 'Expected',      'Confident reading aloud.',       'published', '11111111-1111-1111-1111-111111111103', '11111111-1111-1111-1111-111111111101'),
  ('33333333-3333-3333-3333-333333333301', '22222222-2222-2222-2222-222222222204', 'Emerging',      'Building vocabulary daily.',     'published', '11111111-1111-1111-1111-111111111103', '11111111-1111-1111-1111-111111111101'),
  ('33333333-3333-3333-3333-333333333301', '22222222-2222-2222-2222-222222222205', 'Expected',      'Good comprehension answers.',    'published', '11111111-1111-1111-1111-111111111103', '11111111-1111-1111-1111-111111111101'),
  ('33333333-3333-3333-3333-333333333301', '22222222-2222-2222-2222-222222222206', 'Greater Depth', 'Excellent written responses.',   'published', '11111111-1111-1111-1111-111111111103', '11111111-1111-1111-1111-111111111101'),
  ('33333333-3333-3333-3333-333333333301', '22222222-2222-2222-2222-222222222207', 'Expected',      'Consistent home reading.',       'published', '11111111-1111-1111-1111-111111111103', '11111111-1111-1111-1111-111111111101'),
  ('33333333-3333-3333-3333-333333333301', '22222222-2222-2222-2222-222222222208', 'Emerging',      'Extra phonics support helping.', 'published', '11111111-1111-1111-1111-111111111103', '11111111-1111-1111-1111-111111111101');

-- 8. Draft Maths results (4B, taught by Ms Sofia Alvarez)
INSERT INTO results (assessment_id, pupil_id, grade, comment, status, recorded_by) VALUES
  ('33333333-3333-3333-3333-333333333302', '22222222-2222-2222-2222-222222222201', 'Expected',      'Strong fractions work.',       'draft', '11111111-1111-1111-1111-111111111103'),
  ('33333333-3333-3333-3333-333333333302', '22222222-2222-2222-2222-222222222202', 'Emerging',      'Practice times tables.',       'draft', '11111111-1111-1111-1111-111111111103'),
  ('33333333-3333-3333-3333-333333333302', '22222222-2222-2222-2222-222222222203', 'Greater Depth', 'Great problem solving.',       'draft', '11111111-1111-1111-1111-111111111103'),
  ('33333333-3333-3333-3333-333333333302', '22222222-2222-2222-2222-222222222204', 'Expected',      'Good arithmetic speed.',       'draft', '11111111-1111-1111-1111-111111111103'),
  ('33333333-3333-3333-3333-333333333302', '22222222-2222-2222-2222-222222222205', 'Expected',      'Solid place value.',           'draft', '11111111-1111-1111-1111-111111111103'),
  ('33333333-3333-3333-3333-333333333302', '22222222-2222-2222-2222-222222222206', 'Expected',      'Accurate column method.',      'draft', '11111111-1111-1111-1111-111111111103'),
  ('33333333-3333-3333-3333-333333333302', '22222222-2222-2222-2222-222222222207', 'Greater Depth', 'Excels in reasoning.',         'draft', '11111111-1111-1111-1111-111111111103'),
  ('33333333-3333-3333-3333-333333333302', '22222222-2222-2222-2222-222222222208', 'Emerging',      'Needs number bonds practice.', 'draft', '11111111-1111-1111-1111-111111111103');

-- 9. Draft Science results (4B, taught by Mr Thomas Nguyen — proves subject teaching across classes!)
INSERT INTO results (assessment_id, pupil_id, grade, comment, status, recorded_by) VALUES
  ('33333333-3333-3333-3333-333333333303', '22222222-2222-2222-2222-222222222201', 'Expected',      'Good lab observations.',      'draft', '11111111-1111-1111-1111-111111111104'),
  ('33333333-3333-3333-3333-333333333303', '22222222-2222-2222-2222-222222222202', 'Expected',      'Clear circuit diagram.',      'draft', '11111111-1111-1111-1111-111111111104'),
  ('33333333-3333-3333-3333-333333333303', '22222222-2222-2222-2222-222222222203', 'Greater Depth', 'Asked thoughtful questions.', 'draft', '11111111-1111-1111-1111-111111111104'),
  ('33333333-3333-3333-3333-333333333303', '22222222-2222-2222-2222-222222222204', 'Expected',      'Participated well.',          'draft', '11111111-1111-1111-1111-111111111104'),
  ('33333333-3333-3333-3333-333333333303', '22222222-2222-2222-2222-222222222205', 'Expected',      'Neat experiment notes.',      'draft', '11111111-1111-1111-1111-111111111104'),
  ('33333333-3333-3333-3333-333333333303', '22222222-2222-2222-2222-222222222206', 'Emerging',      'Needs vocabulary review.',    'draft', '11111111-1111-1111-1111-111111111104'),
  ('33333333-3333-3333-3333-333333333303', '22222222-2222-2222-2222-222222222207', 'Expected',      'Accurate predictions.',       'draft', '11111111-1111-1111-1111-111111111104'),
  ('33333333-3333-3333-3333-333333333303', '22222222-2222-2222-2222-222222222208', 'Expected',      'Good group work.',            'draft', '11111111-1111-1111-1111-111111111104');

-- 10. Initial audit entry
INSERT INTO audit_logs (actor_name, actor_email, actor_roles, action, detail) VALUES
  ('System', 'system@demo.ggv', ARRAY['system'], 'demo.reset', 'Loaded synthetic pitch seed (6 accounts, 12 pupils, 3 assessments).');

COMMIT;
