import {
  BookOpen,
  Bot,
  Compass,
  FileText,
  GraduationCap,
  MessageSquareCode,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ErrorBanner, LoadingState, StatCard } from '../components/StateViews';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

export function DashboardPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError('');
      try {
        if (user.role === 'student' && user.student_id) {
          const [stuRes, perfRes, pathsRes] = await Promise.all([
            apiRequest(`/students/${user.student_id}`),
            apiRequest(`/analytics/performance/${user.student_id}`),
            apiRequest(`/learning/paths/${user.student_id}`),
          ]);
          setData({ stuRes, perfRes, pathsRes });
        } else if (user.role === 'faculty') {
          const [studentsRes, deptRes] = await Promise.all([
            apiRequest('/students'),
            apiRequest('/analytics/department-summary'),
          ]);
          setData({ studentsRes, deptRes });
        } else {
          const [overviewRes, deptRes, usersRes] = await Promise.all([
            apiRequest('/admin/overview'),
            apiRequest('/analytics/department-summary'),
            apiRequest('/admin/users'),
          ]);
          setData({ overviewRes, deptRes, usersRes });
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [user]);

  if (loading) return <LoadingState message="Loading your dashboard..." />;
  if (error) return <ErrorBanner error={error} />;

  // STUDENT DASHBOARD
  if (user.role === 'student') {
    const perf = data?.perfRes;
    const student = data?.stuRes?.student;
    const pendingAssignments = (data?.stuRes?.assignments || []).filter((a) => a.status === 'pending').length;
    const activePaths = data?.pathsRes?.paths?.length || 0;

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#172554]">
              Hello, {user.full_name}. Here&apos;s your academic progress.
            </h1>
            <p className="text-sm text-slate-500">
              {student?.register_number} • {student?.department} • Semester {student?.semester} •{' '}
              {perf?.metrics?.attendance_pct >= 75
                ? 'Your attendance is looking good. Keep it consistent.'
                : 'Your attendance is below 75%. Let’s bring it back up.'}
            </p>
          </div>
          <Link
            to="/analytics"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition"
          >
            <TrendingUp className="h-4 w-4" />
            View AI Performance Forecast
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Current CGPA"
            value={student?.cgpa || '0.00'}
            subtitle={`Est. range: ${perf?.prediction?.estimated_cgpa_range?.join(' - ') || 'N/A'}`}
            icon={GraduationCap}
            accent="blue"
          />
          <StatCard
            title="Attendance"
            value={`${perf?.metrics?.attendance_pct ?? 0}%`}
            subtitle="Minimum required: 75%"
            icon={Users}
            accent={perf?.metrics?.attendance_pct >= 75 ? 'emerald' : 'amber'}
          />
          <StatCard
            title="Pending Assignments"
            value={pendingAssignments}
            subtitle="Track submissions in Student Mgmt"
            icon={FileText}
            accent="amber"
          />
          <StatCard
            title="Learning Roadmaps"
            value={activePaths}
            subtitle={student?.career_goal || 'Set your career goal'}
            icon={BookOpen}
            accent="indigo"
          />
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <h2 className="text-base font-bold text-slate-900 mb-4">Subject-Wise Internal Performance</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={perf?.subject_breakdown || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="subject_code" tick={{ fontSize: 12 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="average_score" fill="#2563eb" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
            <h2 className="text-base font-bold text-slate-900">Quick AI Launchpad</h2>
            {[
              { to: '/resume', label: 'Analyze PDF Resume', icon: FileText },
              { to: '/careers', label: 'Explore Career Matches', icon: Compass },
              { to: '/learning', label: 'Continue Learning Path', icon: BookOpen },
              { to: '/interview', label: 'Practice Mock Interview', icon: MessageSquareCode },
              { to: '/admission', label: 'Ask Admission Chatbot', icon: Bot },
            ].map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="flex items-center gap-3 p-3 rounded-xl border border-slate-100 hover:border-blue-200 hover:bg-blue-50/60 transition"
              >
                <item.icon className="h-4 w-4 text-blue-600" />
                <span className="text-sm font-medium text-slate-800">{item.label}</span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // FACULTY & ADMIN DASHBOARD
  const deptSummary = data?.deptRes?.summary || [];
  const totalStudents = data?.deptRes?.total_students || 0;
  const overviewCounts = data?.overviewRes?.counts;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {user.role === 'admin' ? 'Administrator Command Center' : 'Faculty Academic Dashboard'}
          </h1>
          <p className="text-sm text-slate-500">
            Manage students, monitor department performance, and oversee AI guidance tools.
          </p>
        </div>
        <Link
          to="/students"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition"
        >
          <Users className="h-4 w-4" />
          Manage Students
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Students" value={totalStudents} subtitle="Across active departments" icon={Users} accent="blue" />
        <StatCard
          title="Departments"
          value={deptSummary.length}
          subtitle="Academic cohorts tracked"
          icon={GraduationCap}
          accent="indigo"
        />
        <StatCard
          title={user.role === 'admin' ? 'Registered Users' : 'Faculty Access'}
          value={user.role === 'admin' ? overviewCounts?.users || 0 : 'Active'}
          subtitle="Role-based RLS enforced"
          icon={ShieldCheck}
          accent="emerald"
        />
        <StatCard
          title={user.role === 'admin' ? 'Verified Admission Docs' : 'AI Analytics'}
          value={user.role === 'admin' ? overviewCounts?.admission_documents || 0 : 'Ready'}
          subtitle="English & Tamil RAG"
          icon={Bot}
          accent="blue"
        />
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <h2 className="text-base font-bold text-slate-900 mb-4">Department Average CGPA</h2>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={deptSummary}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="department" tick={{ fontSize: 12 }} />
              <YAxis domain={[0, 10]} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="avg_cgpa" fill="#2563eb" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {user.role === 'admin' && data?.usersRes?.users?.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h2 className="text-base font-bold text-slate-900 mb-4">Institutional Users &amp; Faculty</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase">
                  <th className="py-2.5 pr-4">Name</th>
                  <th className="py-2.5 pr-4">Email</th>
                  <th className="py-2.5 pr-4">Role</th>
                  <th className="py-2.5">Department</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.usersRes.users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2.5 pr-4 font-semibold text-slate-800">{u.full_name}</td>
                    <td className="py-2.5 pr-4 text-slate-600">{u.email}</td>
                    <td className="py-2.5 pr-4">
                      <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-semibold uppercase text-[10px]">
                        {u.role}
                      </span>
                    </td>
                    <td className="py-2.5 text-slate-600">{u.department || 'General'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
