import { Router } from 'express';
import { isGeminiConfigured, isSupabaseConfigured } from '../config/env.js';
import { supabaseAdmin } from '../config/supabase.js';
import { demoDb } from '../data/demoStore.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));

router.get('/overview', async (req, res) => {
  if (isSupabaseConfigured && supabaseAdmin && !req.user.is_demo) {
    const [profilesRes, studentsRes, resumesRes, interviewsRes, docsRes] = await Promise.all([
      supabaseAdmin.from('profiles').select('id, role', { count: 'exact' }),
      supabaseAdmin.from('students').select('id, department, cgpa'),
      supabaseAdmin.from('resumes').select('id', { count: 'exact' }),
      supabaseAdmin.from('interview_sessions').select('id', { count: 'exact' }),
      supabaseAdmin.from('admission_documents').select('id', { count: 'exact' }),
    ]);

    return res.json({
      counts: {
        users: profilesRes.count || 0,
        students: studentsRes.data?.length || 0,
        resumes_analyzed: resumesRes.count || 0,
        interview_sessions: interviewsRes.count || 0,
        admission_documents: docsRes.count || 0,
      },
      integrations: {
        supabase_connected: true,
        gemini_ai_connected: isGeminiConfigured,
      },
    });
  }

  return res.json({
    counts: {
      users: demoDb.profiles.length,
      students: demoDb.students.length,
      resumes_analyzed: demoDb.resumes.length,
      interview_sessions: demoDb.interview_sessions.length,
      admission_documents: demoDb.admission_documents.length,
    },
    integrations: {
      supabase_connected: false,
      gemini_ai_connected: isGeminiConfigured,
      demo_mode: true,
    },
  });
});

router.get('/users', async (req, res) => {
  if (isSupabaseConfigured && supabaseAdmin && !req.user.is_demo) {
    const { data, error } = await supabaseAdmin
      .from('profiles')
      .select('id, email, full_name, role, department, is_active, created_at')
      .order('created_at', { ascending: false });
    if (error) return res.status(400).json({ error: error.message });
    return res.json({ users: data || [] });
  }
  return res.json({ users: demoDb.profiles });
});

export default router;
