-- ============================================================================
-- EduCareer AI - Initial Database Schema (Migration 001)
-- ============================================================================
-- Tables:
--   1. profiles
--   2. students
--   3. attendance
--   4. marks
--   5. assignments
--   6. resumes
--   7. skills
--   8. careers
--   9. recommendations
--   10. learning_paths
--   11. learning_progress
--   12. interview_sessions
--   13. admission_documents
--   14. ai_reports
-- ============================================================================

create extension if not exists "pgcrypto";

-- Helper function for automatic updated_at timestamps
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. PROFILES (extends auth.users)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null,
  role text not null check (role in ('student', 'faculty', 'admin')) default 'student',
  department text,
  phone text,
  avatar_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_role on public.profiles(role);
create index if not exists idx_profiles_department on public.profiles(department);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. STUDENTS
-- ----------------------------------------------------------------------------
create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references public.profiles(id) on delete cascade,
  register_number text not null unique,
  department text not null,
  semester integer not null check (semester between 1 and 8),
  batch_year integer not null check (batch_year >= 2000 and batch_year <= 2100),
  section text default 'A',
  cgpa numeric(4, 2) check (cgpa >= 0 and cgpa <= 10) default 0.00,
  interests text[] not null default '{}',
  career_goal text,
  advisor_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_students_user_id on public.students(user_id);
create index if not exists idx_students_dept_sem on public.students(department, semester);
create index if not exists idx_students_advisor_id on public.students(advisor_id);

create trigger trg_students_updated_at
  before update on public.students
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. ATTENDANCE
-- ----------------------------------------------------------------------------
create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  subject_code text not null,
  subject_name text not null,
  semester integer not null check (semester between 1 and 8),
  attendance_date date not null default current_date,
  status text not null check (status in ('present', 'absent', 'late', 'excused')),
  recorded_by uuid references public.profiles(id) on delete set null,
  remarks text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_attendance_student_subject_date unique (student_id, subject_code, attendance_date)
);

create index if not exists idx_attendance_student_id on public.attendance(student_id);
create index if not exists idx_attendance_date on public.attendance(attendance_date);
create index if not exists idx_attendance_subject on public.attendance(subject_code);

create trigger trg_attendance_updated_at
  before update on public.attendance
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. MARKS (Internal & Semester Assessments)
-- ----------------------------------------------------------------------------
create table if not exists public.marks (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  subject_code text not null,
  subject_name text not null,
  semester integer not null check (semester between 1 and 8),
  exam_type text not null check (exam_type in ('internal_1', 'internal_2', 'model', 'semester', 'practical')),
  marks_obtained numeric(5, 2) not null check (marks_obtained >= 0),
  max_marks numeric(5, 2) not null check (max_marks > 0),
  grade text,
  recorded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_marks_valid check (marks_obtained <= max_marks)
);

create index if not exists idx_marks_student_id on public.marks(student_id);
create index if not exists idx_marks_sem_exam on public.marks(semester, exam_type);

create trigger trg_marks_updated_at
  before update on public.marks
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. ASSIGNMENTS
-- ----------------------------------------------------------------------------
create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  subject_code text not null,
  subject_name text not null,
  title text not null,
  description text,
  due_date timestamptz not null,
  submitted_at timestamptz,
  submission_url text,
  status text not null check (status in ('pending', 'submitted', 'graded', 'late')) default 'pending',
  score numeric(5, 2) check (score >= 0 and score <= 100),
  feedback text,
  assigned_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_assignments_student_id on public.assignments(student_id);
create index if not exists idx_assignments_status on public.assignments(status);

create trigger trg_assignments_updated_at
  before update on public.assignments
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 6. RESUMES
-- ----------------------------------------------------------------------------
create table if not exists public.resumes (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  file_name text not null,
  storage_path text not null,
  extracted_text text,
  parsed_sections jsonb not null default '{}'::jsonb,
  target_job_role text,
  job_description text,
  match_score numeric(5, 2) check (match_score >= 0 and match_score <= 100),
  analysis_report jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_resumes_student_id on public.resumes(student_id);

create trigger trg_resumes_updated_at
  before update on public.resumes
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 7. SKILLS
-- ----------------------------------------------------------------------------
create table if not exists public.skills (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  skill_name text not null,
  category text not null check (category in ('technical', 'soft', 'domain', 'tool')) default 'technical',
  proficiency_level text not null check (proficiency_level in ('beginner', 'intermediate', 'advanced', 'expert')) default 'intermediate',
  source text not null check (source in ('manual', 'resume', 'coursework', 'assessment')) default 'manual',
  verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_student_skill unique (student_id, skill_name)
);

create index if not exists idx_skills_student_id on public.skills(student_id);

create trigger trg_skills_updated_at
  before update on public.skills
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 8. CAREERS (Catalog of target career paths)
-- ----------------------------------------------------------------------------
create table if not exists public.careers (
  id uuid primary key default gen_random_uuid(),
  title text not null unique,
  category text not null,
  description text not null,
  required_skills text[] not null default '{}',
  preferred_subjects text[] not null default '{}',
  avg_salary_range text,
  growth_outlook text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_careers_updated_at
  before update on public.careers
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 9. RECOMMENDATIONS (Career Recommendations for Students)
-- ----------------------------------------------------------------------------
create table if not exists public.recommendations (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  career_id uuid references public.careers(id) on delete set null,
  career_title text not null,
  match_percentage numeric(5, 2) not null check (match_percentage >= 0 and match_percentage <= 100),
  matching_skills text[] not null default '{}',
  missing_skills text[] not null default '{}',
  rationale text not null,
  is_demo_ai boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_recommendations_student_id on public.recommendations(student_id);

create trigger trg_recommendations_updated_at
  before update on public.recommendations
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 10. LEARNING_PATHS
-- ----------------------------------------------------------------------------
create table if not exists public.learning_paths (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  career_goal text not null,
  missing_skills text[] not null default '{}',
  roadmap_stages jsonb not null default '[]'::jsonb,
  total_milestones integer not null default 0 check (total_milestones >= 0),
  completed_milestones integer not null default 0 check (completed_milestones >= 0),
  status text not null check (status in ('active', 'completed', 'archived')) default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_learning_paths_student_id on public.learning_paths(student_id);

create trigger trg_learning_paths_updated_at
  before update on public.learning_paths
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 11. LEARNING_PROGRESS
-- ----------------------------------------------------------------------------
create table if not exists public.learning_progress (
  id uuid primary key default gen_random_uuid(),
  learning_path_id uuid not null references public.learning_paths(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  stage_index integer not null check (stage_index >= 0),
  milestone_key text not null,
  milestone_title text not null,
  completed boolean not null default false,
  notes text,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_learning_milestone unique (learning_path_id, milestone_key)
);

create index if not exists idx_learning_progress_path on public.learning_progress(learning_path_id);
create index if not exists idx_learning_progress_student on public.learning_progress(student_id);

create trigger trg_learning_progress_updated_at
  before update on public.learning_progress
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 12. INTERVIEW_SESSIONS
-- ----------------------------------------------------------------------------
create table if not exists public.interview_sessions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  interview_type text not null check (interview_type in ('technical', 'hr', 'role_based')),
  target_role text not null,
  difficulty text not null check (difficulty in ('beginner', 'intermediate', 'advanced')) default 'intermediate',
  questions jsonb not null default '[]'::jsonb,
  answers jsonb not null default '[]'::jsonb,
  evaluation jsonb not null default '{}'::jsonb,
  overall_score numeric(5, 2) check (overall_score >= 0 and overall_score <= 100),
  status text not null check (status in ('in_progress', 'completed')) default 'in_progress',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_interview_sessions_student on public.interview_sessions(student_id);

create trigger trg_interview_sessions_updated_at
  before update on public.interview_sessions
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 13. ADMISSION_DOCUMENTS (Verified Knowledge Source for Admission RAG)
-- ----------------------------------------------------------------------------
create table if not exists public.admission_documents (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null check (category in ('courses', 'eligibility', 'checklist', 'faq', 'fees', 'policy')),
  language text not null check (language in ('en', 'ta')) default 'en',
  content text not null,
  metadata jsonb not null default '{}'::jsonb,
  verified boolean not null default true,
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_admission_docs_lang_cat on public.admission_documents(language, category);

create trigger trg_admission_documents_updated_at
  before update on public.admission_documents
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 14. AI_REPORTS (Audit trail for AI predictions, analyses, and explanations)
-- ----------------------------------------------------------------------------
create table if not exists public.ai_reports (
  id uuid primary key default gen_random_uuid(),
  student_id uuid references public.students(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  module_name text not null check (module_name in (
    'admission_assistant',
    'performance_prediction',
    'resume_analyzer',
    'career_recommendation',
    'learning_path',
    'interview_prep'
  )),
  report_type text not null,
  input_summary jsonb not null default '{}'::jsonb,
  output_payload jsonb not null default '{}'::jsonb,
  model_used text not null,
  is_demo_mode boolean not null default false,
  disclaimer text not null default 'AI-generated estimate for educational guidance; verify with academic advisors.',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_ai_reports_student on public.ai_reports(student_id);
create index if not exists idx_ai_reports_module on public.ai_reports(module_name);

create trigger trg_ai_reports_updated_at
  before update on public.ai_reports
  for each row execute function public.set_updated_at();
