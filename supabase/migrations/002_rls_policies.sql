-- ============================================================================
-- EduCareer AI - Row Level Security & Role-Based Permissions (Migration 002)
-- ============================================================================
-- Security Rules Followed:
--   * RLS enabled on ALL public tables.
--   * Never uses user_metadata for authorization.
--   * Never uses deprecated auth.role(); uses TO authenticated / TO anon.
--   * UPDATE policies always include both USING and WITH CHECK.
--   * Role lookup helper lives in private schema `app_private` with auth.uid() check.
-- ============================================================================

create schema if not exists app_private;
revoke all on schema app_private from public;

create or replace function app_private.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role
  from public.profiles
  where id = (select auth.uid())
  limit 1;
$$;

revoke all on function app_private.current_user_role() from public;
grant execute on function app_private.current_user_role() to authenticated;

create or replace function app_private.current_student_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id
  from public.students
  where user_id = (select auth.uid())
  limit 1;
$$;

revoke all on function app_private.current_student_id() from public;
grant execute on function app_private.current_student_id() to authenticated;

-- Enable RLS on every table
alter table public.profiles enable row level security;
alter table public.students enable row level security;
alter table public.attendance enable row level security;
alter table public.marks enable row level security;
alter table public.assignments enable row level security;
alter table public.resumes enable row level security;
alter table public.skills enable row level security;
alter table public.careers enable row level security;
alter table public.recommendations enable row level security;
alter table public.learning_paths enable row level security;
alter table public.learning_progress enable row level security;
alter table public.interview_sessions enable row level security;
alter table public.admission_documents enable row level security;
alter table public.ai_reports enable row level security;

-- ----------------------------------------------------------------------------
-- 1. PROFILES
-- ----------------------------------------------------------------------------
create policy "profiles_select_own_or_staff"
  on public.profiles for select
  to authenticated
  using (
    id = (select auth.uid())
    or app_private.current_user_role() in ('faculty', 'admin')
  );

create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check (id = (select auth.uid()));

create policy "profiles_update_own_or_admin"
  on public.profiles for update
  to authenticated
  using (
    id = (select auth.uid())
    or app_private.current_user_role() = 'admin'
  )
  with check (
    id = (select auth.uid())
    or app_private.current_user_role() = 'admin'
  );

-- ----------------------------------------------------------------------------
-- 2. STUDENTS
-- ----------------------------------------------------------------------------
create policy "students_select_own_or_staff"
  on public.students for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or app_private.current_user_role() in ('faculty', 'admin')
  );

create policy "students_insert_staff"
  on public.students for insert
  to authenticated
  with check (
    app_private.current_user_role() in ('faculty', 'admin')
    or user_id = (select auth.uid())
  );

create policy "students_update_own_or_staff"
  on public.students for update
  to authenticated
  using (
    user_id = (select auth.uid())
    or app_private.current_user_role() in ('faculty', 'admin')
  )
  with check (
    user_id = (select auth.uid())
    or app_private.current_user_role() in ('faculty', 'admin')
  );

create policy "students_delete_admin"
  on public.students for delete
  to authenticated
  using (app_private.current_user_role() = 'admin');

-- ----------------------------------------------------------------------------
-- 3. ATTENDANCE
-- ----------------------------------------------------------------------------
create policy "attendance_select_own_or_staff"
  on public.attendance for select
  to authenticated
  using (
    student_id = app_private.current_student_id()
    or app_private.current_user_role() in ('faculty', 'admin')
  );

create policy "attendance_write_staff"
  on public.attendance for insert
  to authenticated
  with check (app_private.current_user_role() in ('faculty', 'admin'));

create policy "attendance_update_staff"
  on public.attendance for update
  to authenticated
  using (app_private.current_user_role() in ('faculty', 'admin'))
  with check (app_private.current_user_role() in ('faculty', 'admin'));

create policy "attendance_delete_admin"
  on public.attendance for delete
  to authenticated
  using (app_private.current_user_role() = 'admin');

-- ----------------------------------------------------------------------------
-- 4. MARKS
-- ----------------------------------------------------------------------------
create policy "marks_select_own_or_staff"
  on public.marks for select
  to authenticated
  using (
    student_id = app_private.current_student_id()
    or app_private.current_user_role() in ('faculty', 'admin')
  );

create policy "marks_insert_staff"
  on public.marks for insert
  to authenticated
  with check (app_private.current_user_role() in ('faculty', 'admin'));

create policy "marks_update_staff"
  on public.marks for update
  to authenticated
  using (app_private.current_user_role() in ('faculty', 'admin'))
  with check (app_private.current_user_role() in ('faculty', 'admin'));

create policy "marks_delete_admin"
  on public.marks for delete
  to authenticated
  using (app_private.current_user_role() = 'admin');

-- ----------------------------------------------------------------------------
-- 5. ASSIGNMENTS
-- ----------------------------------------------------------------------------
create policy "assignments_select_own_or_staff"
  on public.assignments for select
  to authenticated
  using (
    student_id = app_private.current_student_id()
    or app_private.current_user_role() in ('faculty', 'admin')
  );

create policy "assignments_insert_staff"
  on public.assignments for insert
  to authenticated
  with check (app_private.current_user_role() in ('faculty', 'admin'));

create policy "assignments_update_own_or_staff"
  on public.assignments for update
  to authenticated
  using (
    student_id = app_private.current_student_id()
    or app_private.current_user_role() in ('faculty', 'admin')
  )
  with check (
    student_id = app_private.current_student_id()
    or app_private.current_user_role() in ('faculty', 'admin')
  );

-- ----------------------------------------------------------------------------
-- 6. RESUMES
-- ----------------------------------------------------------------------------
create policy "resumes_select_own_or_staff"
  on public.resumes for select
  to authenticated
  using (
    student_id = app_private.current_student_id()
    or app_private.current_user_role() in ('faculty', 'admin')
  );

create policy "resumes_insert_own"
  on public.resumes for insert
  to authenticated
  with check (
    student_id = app_private.current_student_id()
    or app_private.current_user_role() in ('faculty', 'admin')
  );

create policy "resumes_update_own"
  on public.resumes for update
  to authenticated
  using (student_id = app_private.current_student_id())
  with check (student_id = app_private.current_student_id());

create policy "resumes_delete_own_or_admin"
  on public.resumes for delete
  to authenticated
  using (
    student_id = app_private.current_student_id()
    or app_private.current_user_role() = 'admin'
  );

-- ----------------------------------------------------------------------------
-- 7. SKILLS
-- ----------------------------------------------------------------------------
create policy "skills_select_own_or_staff"
  on public.skills for select
  to authenticated
  using (
    student_id = app_private.current_student_id()
    or app_private.current_user_role() in ('faculty', 'admin')
  );

create policy "skills_insert_own_or_staff"
  on public.skills for insert
  to authenticated
  with check (
    student_id = app_private.current_student_id()
    or app_private.current_user_role() in ('faculty', 'admin')
  );

create policy "skills_update_own_or_staff"
  on public.skills for update
  to authenticated
  using (
    student_id = app_private.current_student_id()
    or app_private.current_user_role() in ('faculty', 'admin')
  )
  with check (
    student_id = app_private.current_student_id()
    or app_private.current_user_role() in ('faculty', 'admin')
  );

create policy "skills_delete_own_or_admin"
  on public.skills for delete
  to authenticated
  using (
    student_id = app_private.current_student_id()
    or app_private.current_user_role() = 'admin'
  );

-- ----------------------------------------------------------------------------
-- 8. CAREERS (Publicly readable catalog; admin-managed)
-- ----------------------------------------------------------------------------
create policy "careers_select_all"
  on public.careers for select
  to authenticated, anon
  using (true);

create policy "careers_write_admin"
  on public.careers for insert
  to authenticated
  with check (app_private.current_user_role() = 'admin');

create policy "careers_update_admin"
  on public.careers for update
  to authenticated
  using (app_private.current_user_role() = 'admin')
  with check (app_private.current_user_role() = 'admin');

-- ----------------------------------------------------------------------------
-- 9. RECOMMENDATIONS
-- ----------------------------------------------------------------------------
create policy "recommendations_select_own_or_staff"
  on public.recommendations for select
  to authenticated
  using (
    student_id = app_private.current_student_id()
    or app_private.current_user_role() in ('faculty', 'admin')
  );

create policy "recommendations_insert_own_or_staff"
  on public.recommendations for insert
  to authenticated
  with check (
    student_id = app_private.current_student_id()
    or app_private.current_user_role() in ('faculty', 'admin')
  );

-- ----------------------------------------------------------------------------
-- 10. LEARNING_PATHS & 11. LEARNING_PROGRESS
-- ----------------------------------------------------------------------------
create policy "learning_paths_select_own_or_staff"
  on public.learning_paths for select
  to authenticated
  using (
    student_id = app_private.current_student_id()
    or app_private.current_user_role() in ('faculty', 'admin')
  );

create policy "learning_paths_insert_own"
  on public.learning_paths for insert
  to authenticated
  with check (
    student_id = app_private.current_student_id()
    or app_private.current_user_role() in ('faculty', 'admin')
  );

create policy "learning_paths_update_own"
  on public.learning_paths for update
  to authenticated
  using (student_id = app_private.current_student_id())
  with check (student_id = app_private.current_student_id());

create policy "learning_progress_select_own_or_staff"
  on public.learning_progress for select
  to authenticated
  using (
    student_id = app_private.current_student_id()
    or app_private.current_user_role() in ('faculty', 'admin')
  );

create policy "learning_progress_insert_own"
  on public.learning_progress for insert
  to authenticated
  with check (student_id = app_private.current_student_id());

create policy "learning_progress_update_own"
  on public.learning_progress for update
  to authenticated
  using (student_id = app_private.current_student_id())
  with check (student_id = app_private.current_student_id());

-- ----------------------------------------------------------------------------
-- 12. INTERVIEW_SESSIONS
-- ----------------------------------------------------------------------------
create policy "interview_sessions_select_own_or_staff"
  on public.interview_sessions for select
  to authenticated
  using (
    student_id = app_private.current_student_id()
    or app_private.current_user_role() in ('faculty', 'admin')
  );

create policy "interview_sessions_insert_own"
  on public.interview_sessions for insert
  to authenticated
  with check (student_id = app_private.current_student_id());

create policy "interview_sessions_update_own"
  on public.interview_sessions for update
  to authenticated
  using (student_id = app_private.current_student_id())
  with check (student_id = app_private.current_student_id());

-- ----------------------------------------------------------------------------
-- 13. ADMISSION_DOCUMENTS (Publicly readable verified institutional docs)
-- ----------------------------------------------------------------------------
create policy "admission_docs_select_verified"
  on public.admission_documents for select
  to authenticated, anon
  using (verified = true or app_private.current_user_role() = 'admin');

create policy "admission_docs_write_admin"
  on public.admission_documents for insert
  to authenticated
  with check (app_private.current_user_role() = 'admin');

create policy "admission_docs_update_admin"
  on public.admission_documents for update
  to authenticated
  using (app_private.current_user_role() = 'admin')
  with check (app_private.current_user_role() = 'admin');

create policy "admission_docs_delete_admin"
  on public.admission_documents for delete
  to authenticated
  using (app_private.current_user_role() = 'admin');

-- ----------------------------------------------------------------------------
-- 14. AI_REPORTS
-- ----------------------------------------------------------------------------
create policy "ai_reports_select_own_or_staff"
  on public.ai_reports for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or student_id = app_private.current_student_id()
    or app_private.current_user_role() in ('faculty', 'admin')
  );

create policy "ai_reports_insert_authenticated"
  on public.ai_reports for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    or app_private.current_user_role() in ('faculty', 'admin')
  );
