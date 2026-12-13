import { Award, MessageSquareCode, Play, Send } from 'lucide-react';
import { useEffect, useState } from 'react';
import { EmptyState, ErrorBanner, LoadingState } from '../components/StateViews';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

export function InterviewPage() {
  const { user, addNotification } = useAuth();
  const [studentId, setStudentId] = useState(user.student_id || '');
  const [interviewType, setInterviewType] = useState('technical');
  const [targetRole, setTargetRole] = useState('Full-Stack Software Engineer');
  const [difficulty, setDifficulty] = useState('intermediate');
  const [activeSession, setActiveSession] = useState(null);
  const [answers, setAnswers] = useState({});
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function loadHistory(sid) {
    const res = await apiRequest(`/interviews/history/${sid}`);
    setHistory(res.sessions || []);
  }

  useEffect(() => {
    async function init() {
      try {
        let sid = user.student_id;
        if (!sid) {
          const stuRes = await apiRequest('/students');
          sid = stuRes.students?.[0]?.id || '';
        }
        setStudentId(sid);
        if (sid) await loadHistory(sid);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    init();
  }, [user]);

  async function handleStart(e) {
    e.preventDefault();
    if (!studentId) return;
    setBusy(true);
    setError('');
    try {
      const res = await apiRequest('/interviews/start', {
        method: 'POST',
        body: JSON.stringify({
          student_id: studentId,
          interview_type: interviewType,
          target_role: targetRole,
          difficulty,
        }),
      });
      setActiveSession(res.session);
      setAnswers({});
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmitAnswers(e) {
    e.preventDefault();
    if (!activeSession) return;
    setBusy(true);
    setError('');
    try {
      const payload = activeSession.questions.map((q) => ({
        question_id: q.id,
        answer: answers[q.id] || '',
      }));
      const res = await apiRequest(`/interviews/${activeSession.id}/submit`, {
        method: 'POST',
        body: JSON.stringify({ answers: payload }),
      });
      setActiveSession(res.session);
      await loadHistory(studentId);
      addNotification('Interview Evaluated', `Score: ${res.session.overall_score}/100`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LoadingState message="Loading interview studio..." />;

  const evaluation = activeSession?.evaluation;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#172554]">Interview Preparation</h1>
        <p className="text-sm text-slate-500">
          Let&apos;s practice a few questions before your next interview. AI feedback is for practice only.
        </p>
      </div>

      <ErrorBanner error={error} />

      <form onSubmit={handleStart} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm grid md:grid-cols-4 gap-4 items-end">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Interview Type</label>
          <select
            value={interviewType}
            onChange={(e) => setInterviewType(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
          >
            <option value="technical">Technical Mock</option>
            <option value="hr">HR Behavioral</option>
            <option value="role_based">Role-Based Scenario</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Target Role</label>
          <input
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Difficulty</label>
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
          >
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
        </div>
        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
        >
          <Play className="h-4 w-4" />
          Start Session
        </button>
      </form>

      {activeSession && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <MessageSquareCode className="h-5 w-5 text-blue-600" />
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {activeSession.target_role} ({activeSession.interview_type.toUpperCase()})
                </h2>
                <p className="text-xs text-slate-500 capitalize">Status: {activeSession.status}</p>
              </div>
            </div>
            {activeSession.overall_score !== null && (
              <span className="px-3.5 py-1.5 rounded-full bg-blue-100 text-blue-800 text-sm font-extrabold">
                Score: {activeSession.overall_score}/100
              </span>
            )}
          </div>

          {activeSession.status === 'in_progress' ? (
            <form onSubmit={handleSubmitAnswers} className="space-y-4">
              {activeSession.questions.map((q, idx) => (
                <div key={q.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <p className="text-xs font-bold uppercase text-blue-600">
                    Question {idx + 1} • {q.category}
                  </p>
                  <p className="text-sm font-semibold text-slate-900">{q.question}</p>
                  <textarea
                    rows={3}
                    required
                    value={answers[q.id] || ''}
                    onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
                    placeholder="Type your structured answer here..."
                    className="w-full p-3 rounded-xl border border-slate-200 bg-white text-sm"
                  />
                </div>
              ))}
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                {busy ? 'Evaluating Answers...' : 'Submit for AI Evaluation'}
              </button>
            </form>
          ) : (
            <div className="space-y-5">
              <p className="text-sm text-slate-700 bg-blue-50/60 p-4 rounded-xl border border-blue-100">
                {evaluation?.summary}
              </p>

              {evaluation?.rubric && (
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  {Object.entries(evaluation.rubric).map(([k, v]) => (
                    <div key={k} className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-center">
                      <p className="text-[11px] font-bold uppercase text-slate-400">
                        {k.replace(/_/g, ' ')}
                      </p>
                      <p className="text-xl font-extrabold text-blue-700 mt-1">{v}/20</p>
                    </div>
                  ))}
                </div>
              )}
              <p className="text-xs text-slate-500 italic">
                {evaluation?.disclaimer || 'AI evaluation is for practice and self-improvement only; it is not an official recruitment decision.'}
              </p>

              <div className="space-y-2">
                {(evaluation?.question_feedback || []).map((qf) => (
                  <div key={qf.question_id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="flex justify-between text-xs font-bold text-slate-800 mb-1">
                      <span>{qf.question_id.toUpperCase()}</span>
                      <span className="text-blue-600">{qf.score}/100</span>
                    </div>
                    <p className="text-xs text-slate-600">{qf.feedback}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Interview History */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <h2 className="text-base font-bold text-slate-900 mb-3 flex items-center gap-2">
          <Award className="h-5 w-5 text-blue-600" />
          Interview History
        </h2>
        {history.length === 0 ? (
          <EmptyState title="No completed interviews yet" description="Start a mock interview session above to track your progress." />
        ) : (
          <div className="space-y-2">
            {history.map((s) => (
              <button
                key={s.id}
                onClick={() => setActiveSession(s)}
                className="w-full text-left flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-blue-50/50 border border-slate-100 transition"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">{s.target_role}</p>
                  <p className="text-xs text-slate-500 capitalize">{s.interview_type} • {s.difficulty}</p>
                </div>
                <span className="text-xs font-bold text-blue-700 bg-blue-100 px-3 py-1 rounded-full">
                  {s.overall_score !== null ? `${s.overall_score}/100` : 'In Progress'}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
