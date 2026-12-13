import { Router } from 'express';
import { isSupabaseConfigured } from '../config/env.js';
import { supabaseAdmin } from '../config/supabase.js';
import { demoDb, newId } from '../data/demoStore.js';
import { requireAuth } from '../middleware/auth.js';
import { generateStructuredAI, LearningPathSchema } from '../services/aiService.js';

const router = Router();
router.use(requireAuth);

router.get('/paths/:studentId', async (req, res) => {
  const { studentId } = req.params;
  if (req.user.role === 'student' && req.user.student_id !== studentId) {
    return res.status(403).json({ error: 'Access denied' });
  }

  if (isSupabaseConfigured && supabaseAdmin && !req.user.is_demo) {
    const [pathsRes, progRes] = await Promise.all([
      supabaseAdmin.from('learning_paths').select('*').eq('student_id', studentId).order('created_at', { ascending: false }),
      supabaseAdmin.from('learning_progress').select('*').eq('student_id', studentId),
    ]);
    return res.json({
      paths: pathsRes.data || [],
      progress: progRes.data || [],
    });
  }

  return res.json({
    paths: demoDb.learning_paths.filter((p) => p.student_id === studentId),
    progress: demoDb.learning_progress.filter((p) => p.student_id === studentId),
  });
});

router.post('/generate', async (req, res) => {
  const studentId = req.body.student_id || req.user.student_id;
  const { career_goal, missing_skills = [] } = req.body || {};
  if (!studentId || !career_goal) {
    return res.status(400).json({ error: 'student_id and career_goal are required' });
  }
  if (req.user.role === 'student' && req.user.student_id !== studentId) {
    return res.status(403).json({ error: 'Access denied' });
  }

  const prompt = `Create a structured 3-stage personalized learning roadmap for a student aiming to become a "${career_goal}".
Missing skills to cover: ${missing_skills.join(', ') || 'Core industry tools and capstone project'}.
Each stage should include concrete concepts, practical exercises, and a hands-on project.

Return JSON:
{
  "career_goal": "${career_goal}",
  "missing_skills": ["..."],
  "stages": [
    {
      "stage_number": 1,
      "title": "...",
      "duration_weeks": 2,
      "focus_skills": ["..."],
      "milestones": [
        { "key": "s1-m1", "title": "...", "type": "concept|exercise|project", "description": "..." }
      ]
    }
  ]
}`;

  const aiResult = await generateStructuredAI({
    prompt,
    schema: LearningPathSchema,
    fallbackFn: async () => {
      const skillsToLearn =
        missing_skills.length > 0 ? missing_skills : ['System Design', 'Testing', 'Docker', 'Cloud Deployment'];
      return {
        career_goal,
        missing_skills: skillsToLearn,
        stages: [
          {
            stage_number: 1,
            title: 'Stage 1: Core Foundations & Tooling',
            duration_weeks: 2,
            focus_skills: skillsToLearn.slice(0, 2),
            milestones: [
              {
                key: 's1-m1',
                title: `Master fundamentals of ${skillsToLearn[0] || 'Core Concepts'}`,
                type: 'concept',
                description: 'Complete interactive documentation & core syntax drills.',
              },
              {
                key: 's1-m2',
                title: `Hands-on lab: ${skillsToLearn[0] || 'Core'} mini-exercises`,
                type: 'exercise',
                description: 'Solve 5 practical problem sets with automated test cases.',
              },
            ],
          },
          {
            stage_number: 2,
            title: 'Stage 2: Applied Engineering & Integration',
            duration_weeks: 3,
            focus_skills: skillsToLearn.slice(1, 4),
            milestones: [
              {
                key: 's2-m1',
                title: `Build RESTful / Modular module with ${skillsToLearn[1] || 'Framework'}`,
                type: 'exercise',
                description: 'Implement clean error handling, validation, and unit tests.',
              },
              {
                key: 's2-m2',
                title: `Mid-stage Project: ${career_goal} Prototype`,
                type: 'project',
                description: 'Build and document a working prototype on GitHub.',
              },
            ],
          },
          {
            stage_number: 3,
            title: 'Stage 3: Capstone & Production Readiness',
            duration_weeks: 3,
            focus_skills: skillsToLearn,
            milestones: [
              {
                key: 's3-m1',
                title: `Deploy End-to-End ${career_goal} Capstone`,
                type: 'project',
                description: 'Containerize, write README/architecture docs, and prepare demo.',
              },
              {
                key: 's3-m2',
                title: 'Mock Interview & Portfolio Review',
                type: 'exercise',
                description: 'Complete 2 technical mock interviews in EduCareer AI.',
              },
            ],
          },
        ],
      };
    },
  });

  const milestonesFlat = aiResult.data.stages.flatMap((st) =>
    st.milestones.map((m) => ({
      stage_index: st.stage_number,
      milestone_key: m.key,
      milestone_title: m.title,
      completed: false,
    }))
  );

  if (isSupabaseConfigured && supabaseAdmin && !req.user.is_demo) {
    const { data: pathData, error } = await supabaseAdmin
      .from('learning_paths')
      .insert({
        student_id: studentId,
        career_goal: aiResult.data.career_goal,
        missing_skills: aiResult.data.missing_skills,
        roadmap_stages: aiResult.data.stages,
        total_milestones: milestonesFlat.length,
        completed_milestones: 0,
      })
      .select()
      .single();
    if (error) return res.status(400).json({ error: error.message });

    const progressRows = milestonesFlat.map((m) => ({
      ...m,
      learning_path_id: pathData.id,
      student_id: studentId,
    }));
    const { data: progData } = await supabaseAdmin
      .from('learning_progress')
      .insert(progressRows)
      .select();

    return res.status(201).json({
      path: pathData,
      progress: progData || [],
      is_demo_ai: aiResult.is_demo_ai,
    });
  }

  const pathId = newId('lp');
  const demoPath = {
    id: pathId,
    student_id: studentId,
    career_goal: aiResult.data.career_goal,
    missing_skills: aiResult.data.missing_skills,
    roadmap_stages: aiResult.data.stages,
    total_milestones: milestonesFlat.length,
    completed_milestones: 0,
    status: 'active',
    created_at: new Date().toISOString(),
  };
  demoDb.learning_paths.unshift(demoPath);

  const demoProg = milestonesFlat.map((m) => ({
    id: newId('lpr'),
    learning_path_id: pathId,
    student_id: studentId,
    ...m,
  }));
  demoDb.learning_progress.push(...demoProg);

  return res.status(201).json({
    path: demoPath,
    progress: demoProg,
    is_demo_ai: aiResult.is_demo_ai,
  });
});

router.patch('/progress/:progressId', async (req, res) => {
  const { progressId } = req.params;
  const { completed } = req.body || {};

  if (isSupabaseConfigured && supabaseAdmin && !req.user.is_demo) {
    const { data: prog, error } = await supabaseAdmin
      .from('learning_progress')
      .update({
        completed: Boolean(completed),
        completed_at: completed ? new Date().toISOString() : null,
      })
      .eq('id', progressId)
      .select()
      .single();
    if (error) return res.status(400).json({ error: error.message });

    const { data: allProg } = await supabaseAdmin
      .from('learning_progress')
      .select('completed')
      .eq('learning_path_id', prog.learning_path_id);
    const doneCount = (allProg || []).filter((p) => p.completed).length;
    await supabaseAdmin
      .from('learning_paths')
      .update({ completed_milestones: doneCount })
      .eq('id', prog.learning_path_id);

    return res.json({ progress: prog, completed_milestones: doneCount });
  }

  const item = demoDb.learning_progress.find((p) => p.id === progressId);
  if (!item) return res.status(404).json({ error: 'Milestone not found' });
  item.completed = Boolean(completed);
  item.completed_at = completed ? new Date().toISOString() : null;

  const path = demoDb.learning_paths.find((lp) => lp.id === item.learning_path_id);
  if (path) {
    path.completed_milestones = demoDb.learning_progress.filter(
      (p) => p.learning_path_id === path.id && p.completed
    ).length;
  }
  return res.json({ progress: item, completed_milestones: path?.completed_milestones || 0 });
});

export default router;
