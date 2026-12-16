-- ============================================================================
-- RAC Ally — Optional Competition Demonstration Fixtures
-- Note: Keep separate from production schema (001_initial_schema.sql).
-- Never run fictional reports in a production deployment without clearing them.
-- ============================================================================

insert into public.departments (code, name, subjects) values
  ('CS', 'Computer Science', '["Data Structures", "Operating Systems", "Database Management Systems", "Computer Networks", "Software Engineering"]'::jsonb),
  ('COMM', 'Commerce & Management', '["Financial Accounting", "Corporate Law", "Business Economics", "Cost Accounting", "Principles of Management"]'::jsonb),
  ('ENG', 'English Literature', '["British Literary History", "Postcolonial Studies", "Literary Criticism", "Academic Writing"]'::jsonb),
  ('SCI', 'Physical Sciences', '["Linear Algebra", "Organic Chemistry", "Classical Mechanics", "Discrete Mathematics"]'::jsonb)
on conflict (code) do nothing;

-- Honest unconfigured contact placeholders until the college office populates real numbers
insert into public.support_contacts (group_key, title, role_label, phone, email, availability, sort_order, is_configured) values
  ('college_office', 'College Administrative Office', 'General Inquiries & Document Collection', null, null, 'Mon–Fri, 9:00 AM – 4:30 PM (Pending institutional configuration)', 1, false),
  ('anti_ragging', 'Institutional Anti-Ragging Committee', 'Statutory Campus Committee', null, null, 'Pending institutional configuration', 2, false),
  ('welfare_officers', 'Designated Student Welfare Officer', 'Confidential Welfare Coordination', null, null, 'Pending institutional configuration', 3, false),
  ('counsellors', 'Campus Student Counselling Cell', 'Student Guidance & Well-being', null, null, 'Pending institutional configuration', 4, false),
  ('external_helplines', 'National Anti-Ragging Helpline (UGC)', 'Official National Statutory Helpline', '1800-180-5522', 'helpline@antiragging.in', '24x7 Toll-Free National Helpline', 5, true)
on conflict do nothing;
