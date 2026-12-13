# Deployment Guide — EduCareer AI

## 1. Supabase Setup
1. Create a new Supabase project.
2. Apply migrations in order:
   - `supabase/migrations/001_initial_schema.sql`
   - `supabase/migrations/002_rls_policies.sql`
   - `supabase/migrations/003_storage_and_seed.sql`
3. Verify RLS is enabled on all 14 `public` tables and run Supabase Security Advisors.
4. Copy `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` into your backend environment (never expose `SUPABASE_SERVICE_ROLE_KEY` or `GEMINI_API_KEY` to the frontend).

## 2. Backend & ML Service Deployment (Render / Railway / Fly.io)
- **Backend (`backend/`)**:
  - Build command: `npm install`
  - Start command: `npm start`
  - Env vars: `PORT`, `CORS_ORIGIN` (your frontend URL), `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `ML_SERVICE_URL`, `DEMO_MODE=false`
- **ML Service (`ml-service/`)**:
  - Build command: `pip install -r requirements.txt`
  - Start command: `python app.py`
  - Set `ML_SERVICE_URL` in backend to the internal/private URL of the ML service.

## 3. Frontend Deployment (Vercel / Netlify)
- Root directory: `frontend`
- Build command: `npm run build`
- Output directory: `dist`
- Env vars: `VITE_API_BASE_URL` (your deployed backend `/api` URL), `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
