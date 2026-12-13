import { Router } from 'express';
import { isSupabaseConfigured } from '../config/env.js';
import { supabaseAdmin } from '../config/supabase.js';
import { demoDb } from '../data/demoStore.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { predictPerformance } from '../services/mlBridge.js';

const router = Router();
router.use(requireAuth);

router.get('/performance/:studentId', async (req, res) => {
  const { studentId } = req.params;
  if (req.user.role === 'student' && req.user.student_id !== studentId) {
    return res.status(403).json({ error: 'Access denied' });
  }

  let student = null;
  let attendance = [];
  let marks = [];
  let assignments = [];

  if (isSupabaseConfigured && supabaseAdmin && !req.user.is_demo) {
    const [stuRes, attRes, mkRes, asgRes] = await Promise.all([
      supabaseAdmin.from('students').select('*').eq('id', studentId).single(),
      supabaseAdmin.from('attendance').select('*').eq('student_id', studentId),
      supabaseAdmin.from('marks').select('*').eq('student_id', studentId),
      supabaseAdmin.from('assignments').select('*').eq('student_id', studentId),
    ]);
    student = stuRes.data;
    attendance = attRes.data || [];
    marks = mkRes.data || [];
    assignments = asgRes.data || [];
  } else {
    student = demoDb.students.find((s) => s.id === studentId);
    attendance = demoDb.attendance.filter((a) => a.student_id === studentId);
    marks = demoDb.marks.filter((m) => m.student_id === studentId);
    assignments = demoDb.assignments.filter((a) => a.student_id === studentId);
  }

  if (!student) return res.status(404).json({ error: 'Student not found' });

  const totalAtt = attendance.length;
  const presentAtt = attendance.filter((a) => a.status === 'present' || a.status === 'late').length;
  const attendancePct = totalAtt > 0 ? (presentAtt / totalAtt) * 100 : 80;

  const markPercentages = marks.map((m) => (Number(m.marks_obtained) / Number(m.max_marks)) * 100);
  const internalAvg =
    markPercentages.length > 0
      ? markPercentages.reduce((a, b) => a + b, 0) / markPercentages.length
      : 70;

  const gradedAsg = assignments.filter((a) => a.score !== null && a.score !== undefined);
  const assignmentAvg =
    gradedAsg.length > 0
      ? gradedAsg.reduce((acc, a) => acc + Number(a.score), 0) / gradedAsg.length
      : assignments.some((a) => a.status === 'submitted')
      ? 78
      : 65;

  // Group marks by subject to identify weak subjects (< 60%)
  const subjectMap = new Map();
  for (const m of marks) {
    const pct = (Number(m.marks_obtained) / Number(m.max_marks)) * 100;
    const prev = subjectMap.get(m.subject_code) || {
      subject_code: m.subject_code,
      subject_name: m.subject_name,
      scores: [],
    };
    prev.scores.push(pct);
    subjectMap.set(m.subject_code, prev);
  }

  const subjectBreakdown = Array.from(subjectMap.values()).map((s) => {
    const avg = s.scores.reduce((a, b) => a + b, 0) / s.scores.length;
    return {
      subject_code: s.subject_code,
      subject_name: s.subject_name,
      average_score: Number(avg.toFixed(1)),
      is_weak: avg < 60,
    };
  });

  const weakSubjects = subjectBreakdown.filter((s) => s.is_weak);

  // Semester trend for Recharts
  const semMap = new Map();
  for (const m of marks) {
    const pct = (Number(m.marks_obtained) / Number(m.max_marks)) * 100;
    const arr = semMap.get(m.semester) || [];
    arr.push(pct);
    semMap.set(m.semester, arr);
  }
  const semesterTrend = Array.from(semMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([sem, arr]) => ({
      semester: `Sem ${sem}`,
      average: Number((arr.reduce((x, y) => x + y, 0) / arr.length).toFixed(1)),
    }));

  const prediction = await predictPerformance({
    attendancePct,
    internalAvg,
    assignmentAvg,
    prevCgpa: Number(student.cgpa || 7.0),
    weakSubjects,
  });

  res.json({
    student_id: studentId,
    metrics: {
      attendance_pct: Number(attendancePct.toFixed(1)),
      internal_avg: Number(internalAvg.toFixed(1)),
      assignment_avg: Number(assignmentAvg.toFixed(1)),
      current_cgpa: Number(student.cgpa || 0),
    },
    subject_breakdown: subjectBreakdown,
    weak_subjects: weakSubjects,
    semester_trend: semesterTrend,
    prediction,
  });
});

router.get('/department-summary', requireRole('faculty', 'admin'), async (_req, res) => {
  const students =
    isSupabaseConfigured && supabaseAdmin && !_req.user.is_demo
      ? (await supabaseAdmin.from('students').select('*')).data || []
      : demoDb.students;

  const deptStats = new Map();
  for (const s of students) {
    const entry = deptStats.get(s.department) || { department: s.department, count: 0, cgpaSum: 0 };
    entry.count += 1;
    entry.cgpaSum += Number(s.cgpa || 0);
    deptStats.set(s.department, entry);
  }

  const summary = Array.from(deptStats.values()).map((d) => ({
    department: d.department,
    student_count: d.count,
    avg_cgpa: d.count > 0 ? Number((d.cgpaSum / d.count).toFixed(2)) : 0,
  }));

  res.json({ summary, total_students: students.length });
});

export default router;
