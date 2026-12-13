import { Router } from 'express';
import { isSupabaseConfigured } from '../config/env.js';
import { supabaseAdmin } from '../config/supabase.js';
import { demoDb, newId } from '../data/demoStore.js';
import { requireAuth } from '../middleware/auth.js';
import { CareerRecommendationSchema, generateStructuredAI } from '../services/aiService.js';

const router = Router();
router.use(requireAuth);

router.get('/catalog', async (_req, res) => {
  if (isSupabaseConfigured && supabaseAdmin) {
    const { data } = await supabaseAdmin.from('careers').select('*').order('title');
    if (data?.length) return res.json({ careers: data });
  }
  return res.json({ careers: demoDb.careers });
});

router.get('/recommendations/:studentId', async (req, res) => {
  const { studentId } = req.params;
  if (req.user.role === 'student' && req.user.student_id !== studentId) {
    return res.status(403).json({ error: 'Access denied' });
  }

  if (isSupabaseConfigured && supabaseAdmin && !req.user.is_demo) {
    const { data, error } = await supabaseAdmin
      .from('recommendations')
      .select('*')
      .eq('student_id', studentId)
      .order('match_percentage', { ascending: false });
    if (error) return res.status(400).json({ error: error.message });
    return res.json({ recommendations: data || [] });
  }

  return res.json({
    recommendations: demoDb.recommendations
      .filter((r) => r.student_id === studentId)
      .sort((a, b) => b.match_percentage - a.match_percentage),
  });
});

router.post('/recommend/:studentId', async (req, res) => {
  const { studentId } = req.params;
  if (req.user.role === 'student' && req.user.student_id !== studentId) {
    return res.status(403).json({ error: 'Access denied' });
  }

  const { interests = [], project_summary = '' } = req.body || {};

  let student = null;
  let skills = [];
  let marks = [];
  let careers = demoDb.careers;

  if (isSupabaseConfigured && supabaseAdmin && !req.user.is_demo) {
    const [stuRes, skRes, mkRes, carRes] = await Promise.all([
      supabaseAdmin.from('students').select('*').eq('id', studentId).single(),
      supabaseAdmin.from('skills').select('*').eq('student_id', studentId),
      supabaseAdmin.from('marks').select('*').eq('student_id', studentId),
      supabaseAdmin.from('careers').select('*'),
    ]);
    student = stuRes.data;
    skills = skRes.data || [];
    marks = mkRes.data || [];
    if (carRes.data?.length) careers = carRes.data;
  } else {
    student = demoDb.students.find((s) => s.id === studentId);
    skills = demoDb.skills.filter((s) => s.student_id === studentId);
    marks = demoDb.marks.filter((m) => m.student_id === studentId);
  }

  if (!student) return res.status(404).json({ error: 'Student not found' });

  const studentInterests = interests.length ? interests : student.interests || [];
  const skillNames = skills.map((s) => s.skill_name);
  const strongSubjects = marks
    .filter((m) => (m.marks_obtained / m.max_marks) * 100 >= 75)
    .map((m) => m.subject_name);

  const prompt = `Rank the top 4 career paths for this student based on their profile.
Student Department: ${student.department}, CGPA: ${student.cgpa}
Interests: ${studentInterests.join(', ') || 'General Software & Data'}
Technical Skills: ${skillNames.join(', ') || 'None recorded'}
Strong Academic Subjects: ${strongSubjects.join(', ') || 'None recorded'}
Project Experience: ${project_summary || 'Academic coursework projects'}

Available Career Catalog:
${careers.map((c) => `- ${c.title}: required skills [${c.required_skills.join(', ')}], subjects [${c.preferred_subjects.join(', ')}]`).join('\n')}

Return JSON:
{
  "recommendations": [
    {
      "career_title": "...",
      "match_percentage": 0-100,
      "matching_skills": ["..."],
      "missing_skills": ["..."],
      "rationale": "clear explanation referencing skills, subjects, and interests"
    }
  ]
}`;

  const aiResult = await generateStructuredAI({
    prompt,
    schema: CareerRecommendationSchema,
    fallbackFn: async () => {
      const lowerSkills = skillNames.map((s) => s.toLowerCase());
      const lowerSubjects = strongSubjects.map((s) => s.toLowerCase());
      const lowerInterests = studentInterests.map((s) => s.toLowerCase()).join(' ');

      const scored = careers.map((career) => {
        const matching = career.required_skills.filter((reqSkill) =>
          lowerSkills.some((ls) => ls.includes(reqSkill.toLowerCase()) || reqSkill.toLowerCase().includes(ls))
        );
        const missing = career.required_skills.filter((reqSkill) => !matching.includes(reqSkill));
        const subjMatches = career.preferred_subjects.filter((ps) =>
          lowerSubjects.some((ls) => ls.includes(ps.toLowerCase()) || ps.toLowerCase().includes(ls))
        );
        const interestBoost = lowerInterests.includes(career.category.toLowerCase().split(' ')[0]) ? 12 : 0;

        const skillRatio = career.required_skills.length
          ? (matching.length / career.required_skills.length) * 68
          : 30;
        const subjBoost = Math.min(20, subjMatches.length * 10);
        const matchPct = Math.min(96, Math.max(28, Math.round(skillRatio + subjBoost + interestBoost)));

        return {
          career_title: career.title,
          match_percentage: matchPct,
          matching_skills: matching,
          missing_skills: missing,
          rationale: `Matched ${matching.length}/${career.required_skills.length} required skills${
            subjMatches.length ? ` and strong performance in ${subjMatches.join(', ')}` : ''
          }. ${missing.length ? `Building ${missing.slice(0, 3).join(', ')} will boost readiness.` : ''}`,
        };
      });

      scored.sort((a, b) => b.match_percentage - a.match_percentage);
      return { recommendations: scored.slice(0, 4) };
    },
  });

  if (isSupabaseConfigured && supabaseAdmin && !req.user.is_demo) {
    await supabaseAdmin.from('recommendations').delete().eq('student_id', studentId);
    const rows = aiResult.data.recommendations.map((r) => ({
      student_id: studentId,
      career_title: r.career_title,
      match_percentage: r.match_percentage,
      matching_skills: r.matching_skills,
      missing_skills: r.missing_skills,
      rationale: r.rationale,
      is_demo_ai: aiResult.is_demo_ai,
    }));
    const { data } = await supabaseAdmin.from('recommendations').insert(rows).select();
    return res.json({
      recommendations: data || rows,
      model_used: aiResult.model_used,
      is_demo_ai: aiResult.is_demo_ai,
    });
  }

  demoDb.recommendations = demoDb.recommendations.filter((r) => r.student_id !== studentId);
  const saved = aiResult.data.recommendations.map((r) => ({
    id: newId('rec'),
    student_id: studentId,
    ...r,
    is_demo_ai: aiResult.is_demo_ai,
    created_at: new Date().toISOString(),
  }));
  demoDb.recommendations.push(...saved);

  return res.json({
    recommendations: saved,
    model_used: aiResult.model_used,
    is_demo_ai: aiResult.is_demo_ai,
  });
});

export default router;
