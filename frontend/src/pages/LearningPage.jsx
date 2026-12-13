import { BookOpen, CheckSquare, Sparkles, Square } from 'lucide-react';
import { useEffect, useState } from 'react';
import { EmptyState, ErrorBanner, LoadingState } from '../components/StateViews';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

const GOALS = [
  'Full-Stack Software Engineer',
  'AI / Machine Learning Engineer',
  'Data Analyst & BI Specialist',
  'Cloud & DevOps Engineer',
  'Cybersecurity Analyst',
];

export function LearningPage() {
  const { user, addNotification } = useAuth();
  const [studentId, setStudentId] = useState(user.student_id || '');
  const [goal, setGoal] = useState(GOALS[1]);
  const [missingSkillsText, setMissingSkillsText] = useState('TensorFlow, Docker, REST APIs');
  const [paths, setPaths] = useState([]);
  const [progress, setProgress] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  async function loadPaths(sid) {
    const res = await apiRequest(`/learning/paths/${sid}`);
    setPaths(res.paths || []);
    setProgress(res.progress || []);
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
        if (sid) await loadPaths(sid);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    init();
  }, [user]);

  async function handleGenerate(e) {
    e.preventDefault();
    if (!studentId) return;
    setGenerating(true);
    setError('');
    try {
      const missing_skills = missingSkillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      await apiRequest('/learning/generate', {
        method: 'POST',
        body: JSON.stringify({ student_id: studentId, career_goal: goal, missing_skills }),
      });
      await loadPaths(studentId);
      addNotification('Roadmap Created', `Generated learning roadmap for ${goal}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setGenerating(false);
    }
  }

  async function toggleMilestone(item) {
    try {
      await apiRequest(`/learning/progress/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ completed: !item.completed }),
      });
      await loadPaths(studentId);
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) return <LoadingState message="Loading learning roadmaps..." />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#172554]">Personalized Learning Path</h1>
        <p className="text-sm text-slate-500">
          You&apos;re making progress. Continue with your next milestone or start a new roadmap.
        </p>
      </div>

      <ErrorBanner error={error} />

      <form onSubmit={handleGenerate} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm grid md:grid-cols-3 gap-4 items-end">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Career Goal</label>
          <select
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
          >
            {GOALS.map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Missing Skills (comma-separated)</label>
          <input
            value={missingSkillsText}
            onChange={(e) => setMissingSkillsText(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={generating}
          className="inline-flex items-center justify-center gap-2 py-2.5 px-5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
        >
          <Sparkles className="h-4 w-4" />
          {generating ? 'Generating...' : 'Generate Roadmap'}
        </button>
      </form>

      {paths.length === 0 ? (
        <EmptyState
          title="No learning roadmaps yet"
          description="Choose a career goal above to generate a staged learning roadmap with exercises and projects."
        />
      ) : (
        <div className="space-y-6">
          {paths.map((lp) => {
            const pathProg = progress.filter((p) => p.learning_path_id === lp.id);
            const pct = lp.total_milestones > 0
              ? Math.round((lp.completed_milestones / lp.total_milestones) * 100)
              : 0;

            return (
              <div key={lp.id} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600">
                      <BookOpen className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">{lp.career_goal}</h2>
                      <p className="text-xs text-slate-500">
                        {lp.completed_milestones} of {lp.total_milestones} milestones completed
                      </p>
                    </div>
                  </div>
                  <div className="w-48">
                    <div className="flex justify-between text-xs font-bold text-blue-700 mb-1">
                      <span>Progress</span>
                      <span>{pct}%</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-blue-100 overflow-hidden">
                      <div className="h-full bg-blue-600 transition-all" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                </div>

                <div className="grid md:grid-cols-3 gap-4">
                  {(lp.roadmap_stages || []).map((stage) => (
                    <div key={stage.stage_number} className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-3">
                      <div>
                        <span className="text-[11px] font-bold uppercase text-blue-600">
                          {stage.duration_weeks} Weeks
                        </span>
                        <h3 className="text-sm font-bold text-slate-900">{stage.title}</h3>
                      </div>
                      <div className="space-y-2">
                        {(stage.milestones || []).map((m) => {
                          const progItem = pathProg.find((p) => p.milestone_key === m.key);
                          const isDone = progItem?.completed;
                          return (
                            <button
                              key={m.key}
                              type="button"
                              onClick={() => progItem && toggleMilestone(progItem)}
                              className={`w-full text-left p-2.5 rounded-xl border text-xs flex items-start gap-2 transition ${
                                isDone
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                                  : 'bg-white border-slate-200 hover:border-blue-300'
                              }`}
                            >
                              {isDone ? (
                                <CheckSquare className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                              ) : (
                                <Square className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                              )}
                              <div>
                                <p className={`font-semibold ${isDone ? 'line-through' : ''}`}>{m.title}</p>
                                <p className="text-[11px] text-slate-500 mt-0.5">{m.description}</p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
