import { AlertTriangle, Info, Sparkles, TrendingUp } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ErrorBanner, LoadingState, StatCard } from '../components/StateViews';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

export function AnalyticsPage() {
  const { user } = useAuth();
  const [students, setStudents] = useState([]);
  const [selectedId, setSelectedId] = useState(user.student_id || '');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function init() {
      try {
        const res = await apiRequest('/students');
        const list = res.students || [];
        setStudents(list);
        const target = user.student_id || list[0]?.id;
        if (target) {
          setSelectedId(target);
          const perf = await apiRequest(`/analytics/performance/${target}`);
          setReport(perf);
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    init();
  }, [user]);

  async function handleSelectStudent(id) {
    setSelectedId(id);
    setLoading(true);
    try {
      const perf = await apiRequest(`/analytics/performance/${id}`);
      setReport(perf);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  if (loading) return <LoadingState message="Running academic analytics & ML forecast..." />;
  if (error) return <ErrorBanner error={error} />;
  if (!report) return null;

  const { metrics, prediction, subject_breakdown, weak_subjects, semester_trend } = report;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Student Performance Prediction</h1>
          <p className="text-sm text-slate-500">
            Explainable academic trend analysis, weak subject detection, and estimated score ranges.
          </p>
        </div>
        {students.length > 1 && (
          <select
            value={selectedId}
            onChange={(e) => handleSelectStudent(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium"
          >
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.full_name} ({s.register_number})
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Limitations & Estimate Disclaimer */}
      <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4 flex items-start gap-3">
        <Info className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
        <div className="text-xs text-blue-900">
          <p className="font-bold">Engine: {prediction.engine}</p>
          <p className="mt-0.5">{prediction.limitations}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Estimated Score Range"
          value={`${prediction.estimated_score_range[0]}% - ${prediction.estimated_score_range[1]}%`}
          subtitle={`Est. CGPA: ${prediction.estimated_cgpa_range.join(' - ')}`}
          icon={TrendingUp}
          accent="blue"
        />
        <StatCard
          title="Risk Classification"
          value={prediction.risk_level.toUpperCase()}
          subtitle="Based on attendance & internals"
          icon={AlertTriangle}
          accent={prediction.risk_level === 'low' ? 'emerald' : 'amber'}
        />
        <StatCard
          title="Attendance Rate"
          value={`${metrics.attendance_pct}%`}
          subtitle="Target: >= 75%"
          accent="indigo"
        />
        <StatCard
          title="Weak Subjects"
          value={weak_subjects.length}
          subtitle="Subjects scoring below 60%"
          accent={weak_subjects.length > 0 ? 'amber' : 'emerald'}
        />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h2 className="text-base font-bold text-slate-900 mb-4">Semester Academic Trend</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={semester_trend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="semester" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Area type="monotone" dataKey="average" stroke="#2563eb" fill="#dbeafe" strokeWidth={2.5} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h2 className="text-base font-bold text-slate-900 mb-4">Subject Breakdown</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subject_breakdown}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="subject_code" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="average_score" fill="#0284c7" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Explainable Improvement Suggestions */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <div className="flex items-center gap-2 mb-3">
          <Sparkles className="h-5 w-5 text-blue-600" />
          <h2 className="text-base font-bold text-slate-900">Explainable Improvement Suggestions</h2>
        </div>
        <ul className="space-y-2">
          {prediction.explainable_suggestions.map((tip, idx) => (
            <li key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-sm text-slate-700">
              {tip}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
