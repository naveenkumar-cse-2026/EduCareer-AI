import { Router } from 'express';
import multer from 'multer';
import { isSupabaseConfigured } from '../config/env.js';
import { supabaseAdmin } from '../config/supabase.js';
import { demoDb, newId } from '../data/demoStore.js';
import { requireAuth } from '../middleware/auth.js';
import { generateStructuredAI, ResumeAnalysisSchema } from '../services/aiService.js';
import { extractResumeFromPdfBuffer } from '../services/pdfService.js';

const router = Router();
router.use(requireAuth);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype !== 'application/pdf') {
      return cb(new Error('Only PDF files are allowed (max 5 MB).'));
    }
    cb(null, true);
  },
});

router.get('/student/:studentId', async (req, res) => {
  const { studentId } = req.params;
  if (req.user.role === 'student' && req.user.student_id !== studentId) {
    return res.status(403).json({ error: 'Access denied' });
  }

  if (isSupabaseConfigured && supabaseAdmin && !req.user.is_demo) {
    const { data, error } = await supabaseAdmin
      .from('resumes')
      .select('*')
      .eq('student_id', studentId)
      .order('created_at', { ascending: false });
    if (error) return res.status(400).json({ error: error.message });
    return res.json({ resumes: data || [] });
  }

  return res.json({
    resumes: demoDb.resumes.filter((r) => r.student_id === studentId),
  });
});

router.post('/upload', upload.single('resume'), async (req, res) => {
  try {
    const studentId = req.body.student_id || req.user.student_id;
    const targetRole = req.body.target_job_role || 'Software Engineer';
    const jobDescription = req.body.job_description || '';

    if (!studentId) {
      return res.status(400).json({ error: 'student_id is required' });
    }
    if (req.user.role === 'student' && req.user.student_id !== studentId) {
      return res.status(403).json({ error: 'Access denied' });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'Please upload a PDF resume file.' });
    }

    const extracted = await extractResumeFromPdfBuffer(req.file.buffer);
    if (!extracted.text || extracted.text.length < 20) {
      return res.status(400).json({
        error: 'Could not extract readable text from this PDF. Please upload a text-based PDF resume.',
      });
    }

    let storagePath = `local/${studentId}/${Date.now()}-${req.file.originalname}`;
    if (isSupabaseConfigured && supabaseAdmin && !req.user.is_demo) {
      storagePath = `${req.user.id}/${Date.now()}-${req.file.originalname}`;
      await supabaseAdmin.storage
        .from('resumes')
        .upload(storagePath, req.file.buffer, {
          contentType: 'application/pdf',
          upsert: true,
        });
    }

    const prompt = `Analyze this student resume against the target role and job description.
Target Role: ${targetRole}
Job Description: ${jobDescription || 'Standard industry expectations for ' + targetRole}

Extracted Resume Text:
${extracted.text.slice(0, 6000)}

Return JSON matching:
{
  "education": ["..."],
  "skills": ["..."],
  "projects": ["..."],
  "experience": ["..."],
  "matched_skills": ["..."],
  "missing_skills": ["..."],
  "match_score": 0-100,
  "strengths": ["..."],
  "improvement_suggestions": ["..."],
  "summary": "..."
}`;

    const aiResult = await generateStructuredAI({
      prompt,
      schema: ResumeAnalysisSchema,
      fallbackFn: async () => {
        const jdWords = (jobDescription || `${targetRole} JavaScript React Python SQL Git Docker REST API`)
          .toLowerCase();
        const expectedPool = [
          'Python', 'JavaScript', 'React', 'Node.js', 'SQL', 'Git',
          'Docker', 'TypeScript', 'REST API', 'Machine Learning', 'AWS',
        ].filter((s) => jdWords.includes(s.toLowerCase()));

        const foundSkills = extracted.sections.skills;
        const matched = expectedPool.filter((s) =>
          foundSkills.some((f) => f.toLowerCase() === s.toLowerCase())
        );
        const missing = expectedPool.filter(
          (s) => !foundSkills.some((f) => f.toLowerCase() === s.toLowerCase())
        );
        const score =
          expectedPool.length > 0
            ? Math.round((matched.length / expectedPool.length) * 85 + (foundSkills.length > 3 ? 15 : 5))
            : Math.min(90, 45 + foundSkills.length * 6);

        return {
          education: extracted.sections.education.length
            ? extracted.sections.education
            : ['Degree / Academic details detected in PDF'],
          skills: foundSkills,
          projects: extracted.sections.projects.length
            ? extracted.sections.projects
            : ['Project descriptions extracted from resume'],
          experience: extracted.sections.experience,
          matched_skills: matched,
          missing_skills: missing,
          match_score: Math.min(100, Math.max(25, score)),
          strengths: [
            `Detected ${foundSkills.length} relevant technical skills in your PDF.`,
            extracted.sections.projects.length > 0
              ? 'Includes hands-on project descriptions.'
              : 'Clear educational background.',
          ],
          improvement_suggestions: [
            missing.length > 0
              ? `Add or build projects demonstrating: ${missing.join(', ')}.`
              : 'Quantify project impact with metrics (latency, accuracy, users).',
            'Ensure bullet points start with strong action verbs and measurable outcomes.',
          ],
          summary: `Resume parsed (${extracted.pageCount} page(s)) and compared against ${targetRole}.`,
        };
      },
    });

    const recordPayload = {
      student_id: studentId,
      file_name: req.file.originalname,
      storage_path: storagePath,
      extracted_text: extracted.text.slice(0, 10000),
      parsed_sections: extracted.sections,
      target_job_role: targetRole,
      job_description: jobDescription,
      match_score: aiResult.data.match_score,
      analysis_report: {
        ...aiResult.data,
        model_used: aiResult.model_used,
        is_demo_ai: aiResult.is_demo_ai,
      },
    };

    if (isSupabaseConfigured && supabaseAdmin && !req.user.is_demo) {
      const { data, error } = await supabaseAdmin
        .from('resumes')
        .insert(recordPayload)
        .select()
        .single();
      if (error) return res.status(400).json({ error: error.message });
      return res.status(201).json({ resume: data });
    }

    const demoRecord = {
      id: newId('res'),
      ...recordPayload,
      created_at: new Date().toISOString(),
    };
    demoDb.resumes.unshift(demoRecord);
    return res.status(201).json({ resume: demoRecord });
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Resume processing failed' });
  }
});

router.get('/:id/download', async (req, res) => {
  const { id } = req.params;
  let resume = null;
  if (isSupabaseConfigured && supabaseAdmin && !req.user.is_demo) {
    const { data } = await supabaseAdmin.from('resumes').select('*').eq('id', id).single();
    resume = data;
  } else {
    resume = demoDb.resumes.find((r) => r.id === id);
  }

  if (!resume) return res.status(404).json({ error: 'Resume not found' });
  if (req.user.role === 'student' && req.user.student_id !== resume.student_id) {
    return res.status(403).json({ error: 'Access denied' });
  }

  if (isSupabaseConfigured && supabaseAdmin && !req.user.is_demo && resume.storage_path) {
    const { data, error } = await supabaseAdmin.storage
      .from('resumes')
      .createSignedUrl(resume.storage_path, 120);
    if (!error && data?.signedUrl) {
      return res.json({ download_url: data.signedUrl, file_name: resume.file_name });
    }
  }

  return res.json({
    file_name: `${resume.file_name}.txt`,
    extracted_text: resume.extracted_text || '',
    mode: 'demo-text-export',
  });
});

export default router;
