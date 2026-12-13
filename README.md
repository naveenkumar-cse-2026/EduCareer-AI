# EduCareer AI — Education & Career Intelligence Platform

EduCareer AI is a full-stack, modular SaaS platform that connects academic performance, smart student management, PDF resume intelligence, career recommendations, personalized learning roadmaps, mock interview coaching, and bilingual (English & Tamil) admission guidance.

## Architecture

- **Frontend (`frontend/`)**: React 19 + Vite + Tailwind CSS v4 + Recharts + Lucide React
- **Backend (`backend/`)**: Node.js + Express.js + Multer (`pdf-parse`) + Zod + Gemini API (`@google/genai`) + Rate Limiting & Helmet
- **Database & Auth (`supabase/migrations/`)**: Supabase PostgreSQL (14 tables), Row Level Security (RLS), Supabase Auth, and Private Storage bucket (`resumes`)
- **ML Microservice (`ml-service/`)**: Python + Flask + scikit-learn (`RandomForestRegressor` & `RandomForestClassifier`) with automatic rule-based fallback in the backend

## Seven Integrated Modules

1. **AI Admission Assistant (RAG)**: Grounded in verified institutional documents with English (`en`) and Tamil (`ta`) support and source citations.
2. **Smart Student Management**: Student registration, search/filters, attendance logs, internal/semester marks, assignments, and skills.
3. **Student Performance Prediction**: Analyzes attendance, internal marks, assignments, and CGPA to detect weak subjects, plot trends, and output estimated score ranges with clear limitations.
4. **AI Resume Analyzer**: Uploads PDF resumes, extracts text/sections, compares against job descriptions, and reports matched/missing skills.
5. **Career Recommendation Engine**: Ranks careers by combining interests, technical skills, academic subjects, and projects.
6. **Personalized Learning Path Generator**: Generates 3-stage roadmaps with milestones and persistent progress tracking.
7. **AI Interview Preparation Assistant**: Technical, HR, and role-based mock interviews with 4-axis rubric evaluation and session history.

## Local Setup

### 1. Environment Variables
Copy `.env.example` to `.env` at the project root (and/or `backend/.env` and `frontend/.env`):
- For **Demo Mode** (works immediately without external keys): keep `DEMO_MODE=true` and leave `GEMINI_API_KEY` empty.
- For **Production Mode**: set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `GEMINI_API_KEY`, and `DEMO_MODE=false`.

### 2. Database Migrations (Supabase)
Run the SQL files in `supabase/migrations/` in order via Supabase SQL Editor or CLI:
1. `001_initial_schema.sql`
2. `002_rls_policies.sql`
3. `003_storage_and_seed.sql`

### 3. Install & Run

```bash
# Backend (port 5000)
cd backend
npm install
npm run dev

# Frontend (port 5173)
cd frontend
npm install
npm run dev

# Optional Python ML Service (port 8001)
cd ml-service
python -m venv .venv
# Activate venv, then:
pip install -r requirements.txt
python app.py
```

## Installable PWA

EduCareer AI is configured with `vite-plugin-pwa` (`manifest.webmanifest`, service worker `sw.js`, `offline.html` fallback, and `192x192` / `512x512` icons).
- **Caching policy**: Only static application assets are precached. `/api/*` and Supabase endpoints use `NetworkOnly` so private student records and live AI responses are never cached for offline access.
- **Installing**: Open the app over `localhost` (or `https://` in production) and click **Install App** in the top navigation bar, or use your browser's *Add to Home Screen* / *Install* menu.

## Documentation

- [API_DOCS.md](./API_DOCS.md) — Complete REST API reference
- [DEPLOYMENT.md](./DEPLOYMENT.md) — Production deployment guide (Vercel/Netlify, Render/Railway, Supabase, HTTPS)

## Running Tests

```bash
cd backend
npm test
```
