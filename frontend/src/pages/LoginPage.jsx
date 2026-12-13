import { zodResolver } from '@hookform/resolvers/zod';
import { Bot, GraduationCap, Lock, Mail, ShieldCheck, UserCheck } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { PwaControls } from '../components/PwaControls';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../services/api';

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const registerSchema = loginSchema.extend({
  full_name: z.string().min(2, 'Full name is required'),
  role: z.enum(['student', 'faculty', 'admin']),
  department: z.string().min(2),
});

export function LoginPage() {
  const { login, register: registerUser } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login');
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(mode === 'login' ? loginSchema : registerSchema),
    defaultValues: {
      email: '',
      password: '',
      full_name: '',
      role: 'student',
      department: 'CSE',
    },
  });

  async function onSubmit(values) {
    setServerError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login({ email: values.email, password: values.password });
        toast.success('Signed in successfully.');
      } else {
        await registerUser(values);
        toast.success('Account created.');
      }
      navigate('/dashboard');
    } catch (err) {
      setServerError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleForgotPassword() {
    const email = watch('email');
    if (!email || !email.includes('@')) {
      toast.info('Enter your email address above first, then click Forgot password.');
      return;
    }
    try {
      const res = await apiRequest('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      toast.info(res.message);
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleDemoLogin(demoRole) {
    setServerError('');
    setSubmitting(true);
    try {
      await login({ demoRole });
      toast.info(`Signed in to ${demoRole} demo workspace.`);
      navigate('/dashboard');
    } catch (err) {
      setServerError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-sky-100 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-5xl flex justify-end mb-3">
        <PwaControls />
      </div>

      <div className="w-full max-w-5xl grid md:grid-cols-2 bg-white rounded-3xl shadow-xl border border-blue-100 overflow-hidden">
        {/* Left Hero */}
        <div className="bg-gradient-to-br from-blue-600 to-blue-900 text-white p-8 md:p-10 flex flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-2.5 bg-white/15 backdrop-blur px-3.5 py-1.5 rounded-full text-xs font-semibold mb-6">
              <GraduationCap className="h-4 w-4" />
              <span>EduCareer AI Platform</span>
            </div>
            <h1 className="text-3xl font-bold leading-tight">
              Academic progress &amp; career guidance in one place.
            </h1>
            <p className="text-blue-100 text-sm mt-3 leading-relaxed">
              Track attendance and marks, review your resume against job descriptions, plan your
              learning milestones, and practice mock interviews.
            </p>
          </div>

          <div className="space-y-3 mt-8">
            <div className="p-4 rounded-2xl bg-white/10 border border-white/15">
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-200 mb-2">
                Have a question about admission?
              </p>
              <Link
                to="/public-admission"
                className="inline-flex items-center gap-2 text-sm font-semibold text-white hover:underline"
              >
                <Bot className="h-4 w-4" />
                Open Admission Assistant (English / தமிழ்) →
              </Link>
            </div>
          </div>
        </div>

        {/* Right Form */}
        <div className="p-8 md:p-10">
          <div className="flex gap-2 p-1 bg-slate-100 rounded-xl mb-6">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition ${
                mode === 'login' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMode('register')}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition ${
                mode === 'register' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600'
              }`}
            >
              Create Account
            </button>
          </div>

          {serverError && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                  <input
                    {...register('full_name')}
                    placeholder="Ananya Krishnan"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  {errors.full_name && (
                    <p className="text-xs text-red-600 mt-1">{errors.full_name.message}</p>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Role</label>
                    <select
                      {...register('role')}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                    >
                      <option value="student">Student</option>
                      <option value="faculty">Faculty</option>
                      <option value="admin">Administrator</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
                    <select
                      {...register('department')}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                    >
                      <option value="CSE">CSE</option>
                      <option value="AI&DS">AI&amp;DS</option>
                      <option value="ECE">ECE</option>
                      <option value="IT">IT</option>
                      <option value="MECH">MECH</option>
                    </select>
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
              <div className="relative">
                <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="email"
                  {...register('email')}
                  placeholder="you@institution.edu"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              {errors.email && (
                <p className="text-xs text-red-600 mt-1">{errors.email.message}</p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700">Password</label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    className="text-[11px] font-semibold text-blue-600 hover:underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="password"
                  {...register('password')}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              {errors.password && (
                <p className="text-xs text-red-600 mt-1">{errors.password.message}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition disabled:opacity-50"
            >
              {submitting ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>

          {/* Clearly Separated Demo Access */}
          <div className="mt-7 pt-6 border-t border-slate-100">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-3">
              Instant Demo Access (Isolated Sample Dataset)
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleDemoLogin('student')}
                disabled={submitting}
                className="flex flex-col items-center gap-1 p-2.5 rounded-xl border border-blue-100 bg-blue-50/70 hover:bg-blue-100 text-blue-800 transition disabled:opacity-50"
              >
                <GraduationCap className="h-4 w-4" />
                <span className="text-xs font-semibold">Student</span>
              </button>
              <button
                type="button"
                onClick={() => handleDemoLogin('faculty')}
                disabled={submitting}
                className="flex flex-col items-center gap-1 p-2.5 rounded-xl border border-sky-100 bg-sky-50/70 hover:bg-sky-100 text-sky-800 transition disabled:opacity-50"
              >
                <UserCheck className="h-4 w-4" />
                <span className="text-xs font-semibold">Faculty</span>
              </button>
              <button
                type="button"
                onClick={() => handleDemoLogin('admin')}
                disabled={submitting}
                className="flex flex-col items-center gap-1 p-2.5 rounded-xl border border-indigo-100 bg-indigo-50/70 hover:bg-indigo-100 text-indigo-800 transition disabled:opacity-50"
              >
                <ShieldCheck className="h-4 w-4" />
                <span className="text-xs font-semibold">Admin</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
