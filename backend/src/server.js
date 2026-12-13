import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { env, isGeminiConfigured, isSupabaseConfigured } from './config/env.js';
import adminRoutes from './routes/admin.js';
import admissionRoutes from './routes/admission.js';
import analyticsRoutes from './routes/analytics.js';
import authRoutes from './routes/auth.js';
import careerRoutes from './routes/careers.js';
import interviewRoutes from './routes/interviews.js';
import learningRoutes from './routes/learning.js';
import resumeRoutes from './routes/resumes.js';
import studentRoutes from './routes/students.js';

export const app = express();

app.use(helmet());
app.use(
  cors({
    origin: env.corsOrigin.split(',').map((o) => o.trim()),
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));

const aiLimiter = rateLimit({
  windowMs: env.aiRateLimitWindowMs,
  max: env.aiRateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many AI requests. Please wait a moment and try again.' },
});

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'educareer-ai-backend',
    supabase_configured: isSupabaseConfigured,
    gemini_configured: isGeminiConfigured,
    demo_mode: env.demoMode,
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/admission', aiLimiter, admissionRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/resumes', aiLimiter, resumeRoutes);
app.use('/api/careers', aiLimiter, careerRoutes);
app.use('/api/learning', aiLimiter, learningRoutes);
app.use('/api/interviews', aiLimiter, interviewRoutes);
app.use('/api/admin', adminRoutes);

app.use((err, _req, res, _next) => {
  console.error('[Server Error]', err.message);
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
  });
});

if (process.env.NODE_ENV !== 'test') {
  app.listen(env.port, () => {
    console.log(
      `[EduCareer AI Backend] Listening on http://localhost:${env.port} | Supabase=${isSupabaseConfigured} | Gemini=${isGeminiConfigured} | DemoMode=${env.demoMode}`
    );
  });
}
