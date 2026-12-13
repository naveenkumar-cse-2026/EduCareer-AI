import { Router } from 'express';
import { env, isSupabaseConfigured } from '../config/env.js';
import { supabaseAdmin } from '../config/supabase.js';
import { DEMO_USERS, demoDb, newId } from '../data/demoStore.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/demo-accounts', (_req, res) => {
  if (!env.demoMode) {
    return res.json({ demoMode: false, accounts: [] });
  }
  return res.json({
    demoMode: true,
    accounts: DEMO_USERS.map((u) => ({
      role: u.role,
      email: u.email,
      full_name: u.full_name,
      department: u.department,
    })),
  });
});

router.post('/login', async (req, res) => {
  const { email, password, demoRole } = req.body || {};

  // Demo mode quick login or demo credentials
  if (env.demoMode && (demoRole || String(email || '').endsWith('@educareer.demo'))) {
    const user = demoRole
      ? DEMO_USERS.find((u) => u.role === demoRole)
      : DEMO_USERS.find((u) => u.email.toLowerCase() === String(email).toLowerCase());

    if (!user) {
      return res.status(401).json({ error: 'Demo account not found' });
    }

    return res.json({
      token: `demo-token-${user.role}`,
      user,
      mode: 'demo',
    });
  }

  if (!isSupabaseConfigured || !supabaseAdmin) {
    return res.status(400).json({
      error: 'Supabase is not configured. Use Demo Mode or set SUPABASE_URL & SUPABASE_ANON_KEY.',
    });
  }

  const { data, error } = await supabaseAdmin.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data?.session) {
    return res.status(401).json({ error: error?.message || 'Invalid credentials' });
  }

  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('id, email, full_name, role, department')
    .eq('id', data.user.id)
    .single();

  let studentId = null;
  if (!profile || profile.role === 'student') {
    const { data: student } = await supabaseAdmin
      .from('students')
      .select('id')
      .eq('user_id', data.user.id)
      .single();
    studentId = student?.id || null;
  }

  return res.json({
    token: data.session.access_token,
    user: {
      id: data.user.id,
      email: data.user.email,
      full_name: profile?.full_name || data.user.email,
      role: profile?.role || 'student',
      department: profile?.department || null,
      student_id: studentId,
      is_demo: false,
    },
    mode: 'supabase',
  });
});

router.post('/register', async (req, res) => {
  const { email, password, full_name, role = 'student', department = 'CSE', register_number, semester = 1 } = req.body || {};

  if (!email || !password || !full_name) {
    return res.status(400).json({ error: 'email, password, and full_name are required' });
  }

  if (!['student', 'faculty', 'admin'].includes(role)) {
    return res.status(400).json({ error: 'Invalid role' });
  }

  if (!isSupabaseConfigured || !supabaseAdmin) {
    if (!env.demoMode) {
      return res.status(500).json({ error: 'Supabase not configured' });
    }
    const existing = demoDb.profiles.find((p) => p.email.toLowerCase() === email.toLowerCase());
    if (existing) {
      return res.status(409).json({ error: 'Account already exists in demo store' });
    }
    const userId = newId('user');
    let studentId = null;
    if (role === 'student') {
      studentId = newId('stu');
      demoDb.students.push({
        id: studentId,
        user_id: userId,
        full_name,
        email,
        register_number: register_number || `26${department}${Math.floor(100 + Math.random() * 899)}`,
        department,
        semester: Number(semester) || 1,
        batch_year: 2026,
        section: 'A',
        cgpa: 0,
        interests: [],
        career_goal: '',
        is_demo: true,
        created_at: new Date().toISOString(),
      });
    }
    const newUser = { id: userId, email, full_name, role, department, student_id: studentId, is_demo: true };
    demoDb.profiles.push(newUser);
    return res.status(201).json({
      token: `demo-token-${role}`,
      user: newUser,
      mode: 'demo',
    });
  }

  const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name },
  });

  if (createErr || !created?.user) {
    return res.status(400).json({ error: createErr?.message || 'Registration failed' });
  }

  const userId = created.user.id;
  await supabaseAdmin.from('profiles').insert({
    id: userId,
    email,
    full_name,
    role,
    department,
  });

  let studentId = null;
  if (role === 'student') {
    const { data: stu } = await supabaseAdmin
      .from('students')
      .insert({
        user_id: userId,
        register_number: register_number || `26${department}${Math.floor(100 + Math.random() * 899)}`,
        department,
        semester: Number(semester) || 1,
        batch_year: 2026,
      })
      .select('id')
      .single();
    studentId = stu?.id || null;
  }

  return res.status(201).json({
    message: 'Registration successful. Please sign in.',
    user: { id: userId, email, full_name, role, department, student_id: studentId },
  });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

router.post('/forgot-password', async (req, res) => {
  const { email } = req.body || {};
  if (!email) return res.status(400).json({ error: 'Email address is required' });

  if (!isSupabaseConfigured || !supabaseAdmin) {
    return res.json({
      message: 'Demo Mode is active: password reset emails require a connected Supabase project. Use Instant Demo Access on the sign-in page.',
      mode: 'demo',
    });
  }

  const { error } = await supabaseAdmin.auth.resetPasswordForEmail(email, {
    redirectTo: `${process.env.CORS_ORIGIN || 'http://localhost:5173'}/login`,
  });
  if (error) return res.status(400).json({ error: error.message });
  return res.json({ message: 'Password reset instructions sent if this email is registered.' });
});

router.patch('/profile', requireAuth, async (req, res) => {
  const { full_name, department, phone } = req.body || {};
  if (isSupabaseConfigured && supabaseAdmin && !req.user.is_demo) {
    const updates = {};
    if (full_name) updates.full_name = String(full_name).trim();
    if (department) updates.department = String(department).trim();
    if (phone !== undefined) updates.phone = String(phone).trim();
    const { data, error } = await supabaseAdmin
      .from('profiles')
      .update(updates)
      .eq('id', req.user.id)
      .select()
      .single();
    if (error) return res.status(400).json({ error: error.message });
    return res.json({ user: { ...req.user, ...data } });
  }

  const profile = demoDb.profiles.find((p) => p.id === req.user.id);
  if (profile) {
    if (full_name) profile.full_name = String(full_name).trim();
    if (department) profile.department = String(department).trim();
    if (phone !== undefined) profile.phone = String(phone).trim();
  }
  return res.json({ user: { ...req.user, ...(profile || {}) } });
});

export default router;
