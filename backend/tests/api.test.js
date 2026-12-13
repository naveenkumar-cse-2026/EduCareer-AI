import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { app } from '../src/server.js';

let server;
let baseUrl;

test.before(async () => {
  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

async function api(path, options = {}) {
  const { headers, ...rest } = options;
  const res = await fetch(`${baseUrl}${path}`, {
    ...rest,
    headers: {
      'Content-Type': 'application/json',
      ...(headers || {}),
    },
  });
  const data = await res.json();
  return { status: res.status, data };
}

test('Health check reports service status', async () => {
  const { status, data } = await api('/api/health');
  assert.equal(status, 200);
  assert.equal(data.status, 'ok');
});

test('Admission RAG Assistant responds in English and Tamil', async () => {
  const en = await api('/api/admission/chat', {
    method: 'POST',
    body: JSON.stringify({ question: 'What is the eligibility criteria?', language: 'en' }),
  });
  assert.equal(en.status, 200);
  assert.equal(en.data.language, 'en');
  assert.ok(en.data.answer.length > 20);
  assert.ok(en.data.sources.length >= 1);

  const ta = await api('/api/admission/chat', {
    method: 'POST',
    body: JSON.stringify({ question: 'சேர்க்கை தகுதி என்ன?', language: 'ta' }),
  });
  assert.equal(ta.status, 200);
  assert.equal(ta.data.language, 'ta');
  assert.ok(ta.data.answer.length > 20);
});

test('Role-based access control enforces student vs faculty/admin permissions', async () => {
  const studentLogin = await api('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ demoRole: 'student' }),
  });
  assert.equal(studentLogin.status, 200);
  const studentToken = studentLogin.data.token;

  // Student cannot access admin overview
  const adminDenied = await api('/api/admin/overview', {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  assert.equal(adminDenied.status, 403);

  // Student cannot view another student's profile
  const otherStudentDenied = await api('/api/students/demo-stu-2', {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  assert.equal(otherStudentDenied.status, 403);

  // Faculty can list all students
  const facultyLogin = await api('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ demoRole: 'faculty' }),
  });
  const facultyList = await api('/api/students', {
    headers: { Authorization: `Bearer ${facultyLogin.data.token}` },
  });
  assert.equal(facultyList.status, 200);
  assert.ok(facultyList.data.students.length >= 3);
});

test('Performance analytics, career recommendations, learning path, and interview prep work end-to-end', async () => {
  const login = await api('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ demoRole: 'student' }),
  });
  const authHeader = { Authorization: `Bearer ${login.data.token}` };
  const studentId = login.data.user.student_id;

  const perf = await api(`/api/analytics/performance/${studentId}`, { headers: authHeader });
  assert.equal(perf.status, 200);
  assert.ok(Array.isArray(perf.data.prediction.estimated_score_range));
  assert.ok(perf.data.weak_subjects.length >= 1);

  const rec = await api(`/api/careers/recommend/${studentId}`, {
    method: 'POST',
    headers: authHeader,
    body: JSON.stringify({ interests: ['AI', 'Machine Learning'] }),
  });
  assert.equal(rec.status, 200);
  assert.ok(rec.data.recommendations.length >= 1);

  const lp = await api('/api/learning/generate', {
    method: 'POST',
    headers: authHeader,
    body: JSON.stringify({
      student_id: studentId,
      career_goal: 'AI / Machine Learning Engineer',
      missing_skills: ['TensorFlow', 'Docker'],
    }),
  });
  assert.equal(lp.status, 201);
  assert.ok(lp.data.path.roadmap_stages.length >= 3);

  const interview = await api('/api/interviews/start', {
    method: 'POST',
    headers: authHeader,
    body: JSON.stringify({
      student_id: studentId,
      interview_type: 'technical',
      target_role: 'Full-Stack Software Engineer',
    }),
  });
  assert.equal(interview.status, 201);
  const sessionId = interview.data.session.id;

  const evalRes = await api(`/api/interviews/${sessionId}/submit`, {
    method: 'POST',
    headers: authHeader,
    body: JSON.stringify({
      answers: interview.data.session.questions.map((q) => ({
        question_id: q.id,
        answer: 'I would design modular REST APIs with PostgreSQL indexing, caching, and JWT + RLS authorization.',
      })),
    }),
  });
  assert.equal(evalRes.status, 200);
  assert.equal(evalRes.data.session.status, 'completed');
  assert.ok(evalRes.data.session.overall_score > 0);
  assert.ok('relevance' in evalRes.data.session.evaluation.rubric);
  assert.ok('clarity' in evalRes.data.session.evaluation.rubric);

  const patchStu = await api(`/api/students/${studentId}`, {
    method: 'PATCH',
    headers: authHeader,
    body: JSON.stringify({ career_goal: 'Cloud & DevOps Engineer' }),
  });
  assert.equal(patchStu.status, 200);
  assert.equal(patchStu.data.student.career_goal, 'Cloud & DevOps Engineer');

  const forgot = await api('/api/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email: 'ananya.cse@educareer.demo' }),
  });
  assert.equal(forgot.status, 200);
});
