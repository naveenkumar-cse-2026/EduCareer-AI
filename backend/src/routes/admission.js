import { Router } from 'express';
import { isSupabaseConfigured } from '../config/env.js';
import { supabaseAdmin } from '../config/supabase.js';
import { demoDb, newId } from '../data/demoStore.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { answerAdmissionQuery, getVerifiedAdmissionDocs } from '../services/ragService.js';

const router = Router();

// Publicly accessible verified admission documents
router.get('/documents', async (req, res) => {
  const { language } = req.query;
  const docs = await getVerifiedAdmissionDocs(language || null);
  res.json({ documents: docs });
});

// Publicly accessible Admission RAG Chatbot (English & Tamil)
router.post('/chat', async (req, res) => {
  const { question, language = 'en' } = req.body || {};
  if (!question || String(question).trim().length < 2) {
    return res.status(400).json({ error: 'Please enter a valid question.' });
  }

  const result = await answerAdmissionQuery({
    question: String(question).trim(),
    language,
  });

  res.json({
    ...result.data,
    model_used: result.model_used,
    is_demo_ai: result.is_demo_ai,
    disclaimer: 'Responses are grounded in verified institutional admission documents.',
  });
});

// Admin can add verified institutional admission documents
router.post('/documents', requireAuth, requireRole('admin'), async (req, res) => {
  const { title, category, language = 'en', content } = req.body || {};
  if (!title || !category || !content) {
    return res.status(400).json({ error: 'title, category, and content are required' });
  }

  if (isSupabaseConfigured && supabaseAdmin && !req.user.is_demo) {
    const { data, error } = await supabaseAdmin
      .from('admission_documents')
      .insert({
        title,
        category,
        language,
        content,
        verified: true,
        uploaded_by: req.user.id,
      })
      .select()
      .single();
    if (error) return res.status(400).json({ error: error.message });
    return res.status(201).json({ document: data });
  }

  const doc = { id: newId('adm'), title, category, language, content, verified: true };
  demoDb.admission_documents.push(doc);
  return res.status(201).json({ document: doc });
});

export default router;
