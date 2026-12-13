# EduCareer AI — REST API Documentation

Base URL: `http://localhost:5000/api`

All protected endpoints require `Authorization: Bearer <jwt_token>`.

## Health & Authentication
- `GET /health` — Service status, Supabase/Gemini/DemoMode flags.
- `POST /auth/login` — Sign in with `{ email, password }` or `{ demoRole }` (when `DEMO_MODE=true`).
- `POST /auth/register` — Register a new user `{ email, password, full_name, role, department }`.
- `POST /auth/forgot-password` — Trigger Supabase password recovery email `{ email }`.
- `GET /auth/me` — Get current authenticated user profile.
- `PATCH /auth/profile` — Update own profile `{ full_name, department, phone }`.

## Module 1: AI Admission Assistant (RAG)
- `GET /admission/documents?language=en|ta` — List verified institutional admission documents.
- `POST /admission/chat` — Ask admission question `{ question, language: "en"|"ta" }`; returns grounded answer and document sources.
- `POST /admission/documents` *(Admin)* — Add verified admission document.

## Module 2: Smart Student Management
- `GET /students?department=&semester=&search=` — List students (scoped by role).
- `POST /students` *(Faculty/Admin)* — Register student.
- `GET /students/:id` — Get student profile, attendance, marks, assignments, skills.
- `PATCH /students/:id` — Update student profile / career goal / semester.
- `DELETE /students/:id` *(Admin)* — Delete student record.
- `POST /students/:id/attendance` *(Faculty/Admin)* — Record attendance.
- `POST /students/:id/marks` *(Faculty/Admin)* — Record internal/semester marks.
- `POST /students/:id/assignments` *(Faculty/Admin)* — Create assignment.
- `PATCH /students/assignments/:assignmentId` — Update assignment status/score.
- `POST /students/:id/skills` — Add skill to student profile.

## Module 3: Student Performance Prediction
- `GET /analytics/performance/:studentId` — Academic metrics, subject breakdown, weak subjects, semester trend, estimated score/CGPA range, and explainable suggestions.
- `GET /analytics/department-summary` *(Faculty/Admin)* — Department student counts and average CGPA.

## Module 4: AI Resume Analyzer
- `POST /resumes/upload` (`multipart/form-data`: `resume` PDF <= 5MB, `student_id`, `target_job_role`, `job_description`) — Extract PDF text, analyze skills/projects/education, and compare against JD.
- `GET /resumes/student/:studentId` — List analyzed resumes.
- `GET /resumes/:id/download` — Get signed download URL (Supabase Storage) or extracted text export.

## Module 5: Career Recommendation Engine
- `GET /careers/catalog` — List available career paths.
- `GET /careers/recommendations/:studentId` — Get saved recommendations.
- `POST /careers/recommend/:studentId` — Generate ranked career matches `{ interests, project_summary }`.

## Module 6: Personalized Learning Path
- `GET /learning/paths/:studentId` — List student learning roadmaps and milestone progress.
- `POST /learning/generate` — Generate staged learning roadmap `{ student_id, career_goal, missing_skills }`.
- `PATCH /learning/progress/:progressId` — Toggle milestone completion `{ completed }`.

## Module 7: AI Interview Preparation
- `POST /interviews/start` — Start mock interview `{ student_id, interview_type, target_role, difficulty }`.
- `POST /interviews/:sessionId/submit` — Submit answers `{ answers: [{ question_id, answer }] }` for 5-axis rubric evaluation.
- `GET /interviews/history/:studentId` — List past interview sessions.

## Admin
- `GET /admin/overview` *(Admin)* — Platform counts and integration status.
- `GET /admin/users` *(Admin)* — List registered users.
