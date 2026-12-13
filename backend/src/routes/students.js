import { Router } from 'express';
import { isSupabaseConfigured } from '../config/env.js';
import { supabaseAdmin } from '../config/supabase.js';
import { demoDb, newId } from '../data/demoStore.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

function canAccessStudent(user, studentId) {
  if (user.role === 'admin' || user.role === 'faculty') return true;
  return user.student_id === studentId;
}

// List students (faculty/admin see all; student sees own profile)
router.get('/', async (req, res) => {
  const { department, semester, search } = req.query;

  if (isSupabaseConfigured && supabaseAdmin && !req.user.is_demo) {
    let query = supabaseAdmin
      .from('students')
      .select('*, profiles:user_id(full_name, email, phone)');
    if (req.user.role === 'student') {
      query = query.eq('user_id', req.user.id);
    } else {
      if (department) query = query.eq('department', department);
      if (semester) query = query.eq('semester', Number(semester));
    }
    const { data, error } = await query.order('register_number');
    if (error) return res.status(400).json({ error: error.message });

    let rows = (data || []).map((s) => ({
      ...s,
      full_name: s.profiles?.full_name || 'Student',
      email: s.profiles?.email || '',
    }));
    if (search) {
      const q = String(search).toLowerCase();
      rows = rows.filter(
        (r) =>
          r.full_name.toLowerCase().includes(q) ||
          r.register_number.toLowerCase().includes(q) ||
          r.department.toLowerCase().includes(q)
      );
    }
    return res.json({ students: rows });
  }

  let rows = [...demoDb.students];
  if (req.user.role === 'student') {
    rows = rows.filter((s) => s.id === req.user.student_id);
  } else {
    if (department) rows = rows.filter((s) => s.department === department);
    if (semester) rows = rows.filter((s) => s.semester === Number(semester));
  }
  if (search) {
    const q = String(search).toLowerCase();
    rows = rows.filter(
      (r) =>
        r.full_name.toLowerCase().includes(q) ||
        r.register_number.toLowerCase().includes(q) ||
        r.department.toLowerCase().includes(q)
    );
  }
  return res.json({ students: rows });
});

// Create student (faculty/admin)
router.post('/', requireRole('faculty', 'admin'), async (req, res) => {
  const { full_name, email, register_number, department, semester, batch_year = 2026, section = 'A', cgpa = 0, career_goal = '' } = req.body || {};
  if (!full_name || !register_number || !department || !semester) {
    return res.status(400).json({ error: 'full_name, register_number, department, and semester are required' });
  }

  if (isSupabaseConfigured && supabaseAdmin && !req.user.is_demo) {
    const { data, error } = await supabaseAdmin
      .from('students')
      .insert({
        register_number,
        department,
        semester: Number(semester),
        batch_year: Number(batch_year),
        section,
        cgpa: Number(cgpa),
        career_goal,
      })
      .select()
      .single();
    if (error) return res.status(400).json({ error: error.message });
    return res.status(201).json({ student: { ...data, full_name, email } });
  }

  if (demoDb.students.some((s) => s.register_number === register_number)) {
    return res.status(409).json({ error: 'Register number already exists' });
  }
  const student = {
    id: newId('stu'),
    user_id: newId('user'),
    full_name,
    email: email || `${register_number.toLowerCase()}@educareer.demo`,
    register_number,
    department,
    semester: Number(semester),
    batch_year: Number(batch_year),
    section,
    cgpa: Number(cgpa),
    interests: [],
    career_goal,
    is_demo: true,
    created_at: new Date().toISOString(),
  };
  demoDb.students.push(student);
  return res.status(201).json({ student });
});

// Get full academic profile for a student
router.get('/:id', async (req, res) => {
  const { id } = req.params;
  if (!canAccessStudent(req.user, id)) {
    return res.status(403).json({ error: 'Access denied to this student record' });
  }

  if (isSupabaseConfigured && supabaseAdmin && !req.user.is_demo) {
    const [stuRes, attRes, mkRes, asgRes, skRes] = await Promise.all([
      supabaseAdmin.from('students').select('*, profiles:user_id(full_name, email)').eq('id', id).single(),
      supabaseAdmin.from('attendance').select('*').eq('student_id', id).order('attendance_date', { ascending: false }),
      supabaseAdmin.from('marks').select('*').eq('student_id', id).order('semester', { ascending: false }),
      supabaseAdmin.from('assignments').select('*').eq('student_id', id).order('due_date', { ascending: false }),
      supabaseAdmin.from('skills').select('*').eq('student_id', id),
    ]);
    if (stuRes.error || !stuRes.data) return res.status(404).json({ error: 'Student not found' });
    return res.json({
      student: {
        ...stuRes.data,
        full_name: stuRes.data.profiles?.full_name || 'Student',
        email: stuRes.data.profiles?.email || '',
      },
      attendance: attRes.data || [],
      marks: mkRes.data || [],
      assignments: asgRes.data || [],
      skills: skRes.data || [],
    });
  }

  const student = demoDb.students.find((s) => s.id === id);
  if (!student) return res.status(404).json({ error: 'Student not found' });

  return res.json({
    student,
    attendance: demoDb.attendance.filter((a) => a.student_id === id),
    marks: demoDb.marks.filter((m) => m.student_id === id),
    assignments: demoDb.assignments.filter((a) => a.student_id === id),
    skills: demoDb.skills.filter((sk) => sk.student_id === id),
  });
});

// Update student profile / career goal / semester
router.patch('/:id', async (req, res) => {
  const { id } = req.params;
  if (!canAccessStudent(req.user, id)) {
    return res.status(403).json({ error: 'Access denied' });
  }
  const { full_name, department, semester, cgpa, career_goal, interests } = req.body || {};

  if (isSupabaseConfigured && supabaseAdmin && !req.user.is_demo) {
    const updates = {};
    if (department) updates.department = department;
    if (semester !== undefined) updates.semester = Number(semester);
    if (cgpa !== undefined && req.user.role !== 'student') updates.cgpa = Number(cgpa);
    if (career_goal !== undefined) updates.career_goal = career_goal;
    if (Array.isArray(interests)) updates.interests = interests;

    const { data, error } = await supabaseAdmin
      .from('students')
      .update(updates)
      .eq('id', id)
      .select()
      .single();
    if (error) return res.status(400).json({ error: error.message });
    return res.json({ student: data });
  }

  const student = demoDb.students.find((s) => s.id === id);
  if (!student) return res.status(404).json({ error: 'Student not found' });
  if (full_name) student.full_name = full_name;
  if (department) student.department = department;
  if (semester !== undefined) student.semester = Number(semester);
  if (cgpa !== undefined && req.user.role !== 'student') student.cgpa = Number(cgpa);
  if (career_goal !== undefined) student.career_goal = career_goal;
  if (Array.isArray(interests)) student.interests = interests;
  return res.json({ student });
});

// Delete student (admin only)
router.delete('/:id', requireRole('admin'), async (req, res) => {
  const { id } = req.params;
  if (isSupabaseConfigured && supabaseAdmin && !req.user.is_demo) {
    const { error } = await supabaseAdmin.from('students').delete().eq('id', id);
    if (error) return res.status(400).json({ error: error.message });
    return res.json({ deleted: true, id });
  }

  const idx = demoDb.students.findIndex((s) => s.id === id);
  if (idx === -1) return res.status(404).json({ error: 'Student not found' });
  demoDb.students.splice(idx, 1);
  return res.json({ deleted: true, id });
});

// Record attendance (faculty/admin)
router.post('/:id/attendance', requireRole('faculty', 'admin'), async (req, res) => {
  const { id } = req.params;
  const { subject_code, subject_name, semester = 6, attendance_date, status } = req.body || {};
  if (!subject_code || !subject_name || !status) {
    return res.status(400).json({ error: 'subject_code, subject_name, and status are required' });
  }

  if (isSupabaseConfigured && supabaseAdmin && !req.user.is_demo) {
    const { data, error } = await supabaseAdmin
      .from('attendance')
      .insert({
        student_id: id,
        subject_code,
        subject_name,
        semester: Number(semester),
        attendance_date: attendance_date || new Date().toISOString().slice(0, 10),
        status,
        recorded_by: req.user.id,
      })
      .select()
      .single();
    if (error) return res.status(400).json({ error: error.message });
    return res.status(201).json({ record: data });
  }

  const record = {
    id: newId('att'),
    student_id: id,
    subject_code,
    subject_name,
    semester: Number(semester),
    attendance_date: attendance_date || new Date().toISOString().slice(0, 10),
    status,
  };
  demoDb.attendance.unshift(record);
  return res.status(201).json({ record });
});

// Record marks (faculty/admin)
router.post('/:id/marks', requireRole('faculty', 'admin'), async (req, res) => {
  const { id } = req.params;
  const { subject_code, subject_name, semester = 6, exam_type = 'internal_1', marks_obtained, max_marks = 100 } = req.body || {};
  if (!subject_code || !subject_name || marks_obtained === undefined) {
    return res.status(400).json({ error: 'subject_code, subject_name, and marks_obtained are required' });
  }

  const pct = (Number(marks_obtained) / Number(max_marks)) * 100;
  const grade = pct >= 90 ? 'O' : pct >= 80 ? 'A+' : pct >= 70 ? 'A' : pct >= 60 ? 'B+' : pct >= 50 ? 'B' : 'C';

  if (isSupabaseConfigured && supabaseAdmin && !req.user.is_demo) {
    const { data, error } = await supabaseAdmin
      .from('marks')
      .insert({
        student_id: id,
        subject_code,
        subject_name,
        semester: Number(semester),
        exam_type,
        marks_obtained: Number(marks_obtained),
        max_marks: Number(max_marks),
        grade,
        recorded_by: req.user.id,
      })
      .select()
      .single();
    if (error) return res.status(400).json({ error: error.message });
    return res.status(201).json({ record: data });
  }

  const record = {
    id: newId('mk'),
    student_id: id,
    subject_code,
    subject_name,
    semester: Number(semester),
    exam_type,
    marks_obtained: Number(marks_obtained),
    max_marks: Number(max_marks),
    grade,
  };
  demoDb.marks.unshift(record);
  return res.status(201).json({ record });
});

// Create or update assignment
router.post('/:id/assignments', requireRole('faculty', 'admin'), async (req, res) => {
  const { id } = req.params;
  const { subject_code, subject_name, title, due_date } = req.body || {};
  if (!subject_code || !subject_name || !title) {
    return res.status(400).json({ error: 'subject_code, subject_name, and title are required' });
  }

  if (isSupabaseConfigured && supabaseAdmin && !req.user.is_demo) {
    const { data, error } = await supabaseAdmin
      .from('assignments')
      .insert({
        student_id: id,
        subject_code,
        subject_name,
        title,
        due_date: due_date || new Date(Date.now() + 7 * 86400000).toISOString(),
        status: 'pending',
        assigned_by: req.user.id,
      })
      .select()
      .single();
    if (error) return res.status(400).json({ error: error.message });
    return res.status(201).json({ assignment: data });
  }

  const assignment = {
    id: newId('asg'),
    student_id: id,
    subject_code,
    subject_name,
    title,
    due_date: due_date || new Date(Date.now() + 7 * 86400000).toISOString(),
    status: 'pending',
    score: null,
    feedback: null,
  };
  demoDb.assignments.unshift(assignment);
  return res.status(201).json({ assignment });
});

router.patch('/assignments/:assignmentId', async (req, res) => {
  const { assignmentId } = req.params;
  const { status, score, feedback } = req.body || {};

  if (isSupabaseConfigured && supabaseAdmin && !req.user.is_demo) {
    const updates = {};
    if (status) updates.status = status;
    if (score !== undefined) updates.score = Number(score);
    if (feedback !== undefined) updates.feedback = feedback;
    if (status === 'submitted') updates.submitted_at = new Date().toISOString();

    const { data, error } = await supabaseAdmin
      .from('assignments')
      .update(updates)
      .eq('id', assignmentId)
      .select()
      .single();
    if (error) return res.status(400).json({ error: error.message });
    return res.json({ assignment: data });
  }

  const item = demoDb.assignments.find((a) => a.id === assignmentId);
  if (!item) return res.status(404).json({ error: 'Assignment not found' });
  if (status) item.status = status;
  if (score !== undefined) item.score = Number(score);
  if (feedback !== undefined) item.feedback = feedback;
  return res.json({ assignment: item });
});

// Add skill to student profile
router.post('/:id/skills', async (req, res) => {
  const { id } = req.params;
  if (!canAccessStudent(req.user, id)) {
    return res.status(403).json({ error: 'Access denied' });
  }
  const { skill_name, category = 'technical', proficiency_level = 'intermediate' } = req.body || {};
  if (!skill_name) return res.status(400).json({ error: 'skill_name is required' });

  if (isSupabaseConfigured && supabaseAdmin && !req.user.is_demo) {
    const { data, error } = await supabaseAdmin
      .from('skills')
      .upsert(
        { student_id: id, skill_name, category, proficiency_level, source: 'manual' },
        { onConflict: 'student_id,skill_name' }
      )
      .select()
      .single();
    if (error) return res.status(400).json({ error: error.message });
    return res.status(201).json({ skill: data });
  }

  const existing = demoDb.skills.find(
    (s) => s.student_id === id && s.skill_name.toLowerCase() === skill_name.toLowerCase()
  );
  if (existing) {
    existing.proficiency_level = proficiency_level;
    return res.json({ skill: existing });
  }
  const skill = {
    id: newId('sk'),
    student_id: id,
    skill_name,
    category,
    proficiency_level,
    source: 'manual',
    verified: false,
  };
  demoDb.skills.push(skill);
  return res.status(201).json({ skill });
});

export default router;
