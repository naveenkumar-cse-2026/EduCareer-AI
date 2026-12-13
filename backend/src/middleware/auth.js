import { env, isSupabaseConfigured } from '../config/env.js';
import { supabaseAdmin } from '../config/supabase.js';
import { DEMO_USERS } from '../data/demoStore.js';

export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    // Demo token support (only when DEMO_MODE is enabled)
    if (env.demoMode && token.startsWith('demo-token-')) {
      const role = token.replace('demo-token-', '');
      const demoUser = DEMO_USERS.find((u) => u.role === role);
      if (!demoUser) {
        return res.status(401).json({ error: 'Invalid demo token' });
      }
      req.user = { ...demoUser, token };
      return next();
    }

    if (!isSupabaseConfigured || !supabaseAdmin) {
      return res.status(401).json({ error: 'Invalid token or Supabase not configured' });
    }

    const { data, error } = await supabaseAdmin.auth.getUser(token);
    if (error || !data?.user) {
      return res.status(401).json({ error: 'Invalid or expired session token' });
    }

    // Fetch role from profiles table (never trust user_metadata for authorization)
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

    req.user = {
      id: data.user.id,
      email: data.user.email,
      full_name: profile?.full_name || data.user.email,
      role: profile?.role || 'student',
      department: profile?.department || null,
      student_id: studentId,
      is_demo: false,
      token,
    };

    return next();
  } catch (err) {
    return res.status(401).json({ error: 'Authentication verification failed' });
  }
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Access denied. Required role: ${allowedRoles.join(' or ')}`,
      });
    }
    return next();
  };
}
