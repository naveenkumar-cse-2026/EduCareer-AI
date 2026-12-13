import { Router } from 'express';
import { isSupabaseConfigured } from '../config/env.js';
import { supabaseAdmin } from '../config/supabase.js';
import { demoDb, newId } from '../data/demoStore.js';
import { requireAuth } from '../middleware/auth.js';
import {
  generateStructuredAI,
  InterviewEvaluationSchema,
  InterviewQuestionsSchema,
} from '../services/aiService.js';

const router = Router();
router.use(requireAuth);

router.get('/history/:studentId', async (req, res) => {
  const { studentId } = req.params;
  if (req.user.role === 'student' && req.user.student_id !== studentId) {
    return res.status(403).json({ error: 'Access denied' });
  }

  if (isSupabaseConfigured && supabaseAdmin && !req.user.is_demo) {
    const { data, error } = await supabaseAdmin
      .from('interview_sessions')
      .select('*')
      .eq('student_id', studentId)
      .order('created_at', { ascending: false });
    if (error) return res.status(400).json({ error: error.message });
    return res.json({ sessions: data || [] });
  }

  return res.json({
    sessions: demoDb.interview_sessions.filter((s) => s.student_id === studentId),
  });
});

router.post('/start', async (req, res) => {
  const studentId = req.body.student_id || req.user.student_id;
  const { interview_type = 'technical', target_role = 'Full-Stack Software Engineer', difficulty = 'intermediate' } = req.body || {};

  if (!studentId) return res.status(400).json({ error: 'student_id is required' });

  const prompt = `Generate 3 realistic ${interview_type} interview questions for a ${difficulty}-level "${target_role}" candidate.
Return JSON:
{
  "questions": [
    { "id": "q1", "question": "...", "category": "...", "expected_points": ["..."] }
  ]
}`;

  const aiResult = await generateStructuredAI({
    prompt,
    schema: InterviewQuestionsSchema,
    fallbackFn: async () => {
      if (interview_type === 'hr') {
        return {
          questions: [
            {
              id: 'q1',
              question: 'Tell me about a challenging academic or team project and how you resolved conflicts or blockers.',
              category: 'Behavioral / Teamwork',
              expected_points: ['STAR format', 'Clear ownership', 'Measurable outcome'],
            },
            {
              id: 'q2',
              question: `Why are you interested in the ${target_role} role, and how have your projects prepared you?`,
              category: 'Motivation & Fit',
              expected_points: ['Alignment with role', 'Specific skills/projects'],
            },
            {
              id: 'q3',
              question: 'Describe a time you received critical feedback and how you improved.',
              category: 'Growth Mindset',
              expected_points: ['Receptiveness', 'Concrete action taken'],
            },
          ],
        };
      }
      return {
        questions: [
          {
            id: 'q1',
            question: `Explain the core architecture and trade-offs you would consider when designing a scalable ${target_role} solution.`,
            category: 'System & Role Design',
            expected_points: ['Modularity', 'Data flow', 'Performance & reliability'],
          },
          {
            id: 'q2',
            question: 'How do you debug a slow database query or API bottleneck in production?',
            category: 'Problem Solving',
            expected_points: ['Indexing / EXPLAIN', 'Profiling', 'Caching or pagination'],
          },
          {
            id: 'q3',
            question: 'What is the difference between authentication and authorization, and how do you enforce both securely?',
            category: 'Security & Best Practices',
            expected_points: ['JWT/Session verification', 'RBAC / RLS policies', 'Least privilege'],
          },
        ],
      };
    },
  });

  const payload = {
    student_id: studentId,
    interview_type,
    target_role,
    difficulty,
    questions: aiResult.data.questions,
    answers: [],
    evaluation: {},
    overall_score: null,
    status: 'in_progress',
  };

  if (isSupabaseConfigured && supabaseAdmin && !req.user.is_demo) {
    const { data, error } = await supabaseAdmin
      .from('interview_sessions')
      .insert(payload)
      .select()
      .single();
    if (error) return res.status(400).json({ error: error.message });
    return res.status(201).json({ session: data, is_demo_ai: aiResult.is_demo_ai });
  }

  const session = { id: newId('int'), ...payload, created_at: new Date().toISOString() };
  demoDb.interview_sessions.unshift(session);
  return res.status(201).json({ session, is_demo_ai: aiResult.is_demo_ai });
});

router.post('/:sessionId/submit', async (req, res) => {
  const { sessionId } = req.params;
  const { answers = [] } = req.body || {};

  let session = null;
  if (isSupabaseConfigured && supabaseAdmin && !req.user.is_demo) {
    const { data } = await supabaseAdmin.from('interview_sessions').select('*').eq('id', sessionId).single();
    session = data;
  } else {
    session = demoDb.interview_sessions.find((s) => s.id === sessionId);
  }

  if (!session) return res.status(404).json({ error: 'Interview session not found' });

  const prompt = `Evaluate the student's mock interview answers for "${session.target_role}" (${session.interview_type}).
Questions & Answers:
${session.questions.map((q) => {
  const ans = answers.find((a) => a.question_id === q.id)?.answer || '(No answer provided)';
  return `Q [${q.id}]: ${q.question}\nExpected points: ${q.expected_points.join(', ')}\nStudent Answer: ${ans}`;
}).join('\n\n')}

Return JSON matching:
{
  "overall_score": 0-100,
  "rubric": { "technical_accuracy": 0-20, "clarity": 0-20, "relevance": 0-20, "problem_solving": 0-20, "communication": 0-20 },
  "question_feedback": [{ "question_id": "q1", "score": 0-100, "feedback": "..." }],
  "improvement_suggestions": ["..."],
  "summary": "..."
}`;

  const aiResult = await generateStructuredAI({
    prompt,
    schema: InterviewEvaluationSchema,
    fallbackFn: async () => {
      const qFeedback = session.questions.map((q) => {
        const ans = String(answers.find((a) => a.question_id === q.id)?.answer || '').trim();
        const wordCount = ans ? ans.split(/\s+/).length : 0;
        const score = wordCount === 0 ? 10 : Math.min(92, Math.max(45, 42 + wordCount * 1.4));
        return {
          question_id: q.id,
          score: Math.round(score),
          feedback:
            wordCount < 15
              ? `Answer is brief (${wordCount} words). Expand using concrete examples and cover: ${q.expected_points.join(', ')}.`
              : `Good structured response (${wordCount} words). Reinforce with metrics and edge-case trade-offs.`,
        };
      });
      const avg = Math.round(
        qFeedback.reduce((sum, item) => sum + item.score, 0) / Math.max(1, qFeedback.length)
      );
      const fifth = Math.round(avg / 5);
      return {
        overall_score: avg,
        rubric: {
          technical_accuracy: Math.min(20, fifth + 1),
          clarity: Math.min(20, fifth),
          relevance: Math.min(20, fifth),
          problem_solving: Math.min(20, Math.max(0, fifth - 1)),
          communication: Math.min(20, fifth),
        },
        question_feedback: qFeedback,
        improvement_suggestions: [
          'Use the STAR (Situation, Task, Action, Result) framework for behavioral answers.',
          'State time/space or architectural trade-offs explicitly in technical answers.',
        ],
        summary: `Completed ${session.interview_type} mock interview with an overall practice score of ${avg}/100.`,
        disclaimer: 'AI evaluation is for practice and self-improvement only; it is not an official recruitment decision.',
      };
    },
  });

  if (isSupabaseConfigured && supabaseAdmin && !req.user.is_demo) {
    const { data, error } = await supabaseAdmin
      .from('interview_sessions')
      .update({
        answers,
        evaluation: { ...aiResult.data, is_demo_ai: aiResult.is_demo_ai },
        overall_score: aiResult.data.overall_score,
        status: 'completed',
      })
      .eq('id', sessionId)
      .select()
      .single();
    if (error) return res.status(400).json({ error: error.message });
    return res.json({ session: data, is_demo_ai: aiResult.is_demo_ai });
  }

  session.answers = answers;
  session.evaluation = { ...aiResult.data, is_demo_ai: aiResult.is_demo_ai };
  session.overall_score = aiResult.data.overall_score;
  session.status = 'completed';
  return res.json({ session, is_demo_ai: aiResult.is_demo_ai });
});

export default router;
