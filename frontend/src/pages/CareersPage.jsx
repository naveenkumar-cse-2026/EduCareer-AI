import { ArrowRight, Compass, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { EmptyState, ErrorBanner, LoadingState } from '../components/StateViews';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

const INTEREST_OPTIONS = [
  'Artificial Intelligence',
  'Full-Stack Development',
  'Data Analytics',
  'Cloud Infrastructure',
  'Cybersecurity',
];

export function CareersPage() {
  const { user, addNotification } = useAuth();
  const navigate = useNavigate();
  const [studentId, setStudentId] = useState(user.student_id || '');
  const [interests, setInterests] = useState(['Artificial Intelligence', 'Full-Stack Development']);
  const [projectSummary, setProjectSummary] = useState('');
  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    async function init() {
      try {
        let sid = user.student_id;
        if (!sid) {
          const stuRes = await apiRequest('/students');
          sid = stuRes.students?.[0]?.id || '';
        }
        setStudentId(sid);
        if (sid) {
          const recRes = await apiRequest(`/careers/recommendations/${sid}`);
          setRecommendations(recRes.recommendations || []);
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    init();
  }, [user]);

  function toggleInterest(tag) {
    setInterests((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }

  async function handleGenerate() {
    if (!studentId) return;
    setRunning(true);
    setError('');
    try {
      const res = await apiRequest(`/careers/recommend/${studentId}`, {
        method: 'POST',
        body: JSON.stringify({ interests, project_summary: projectSummary }),
      });
      setRecommendations(res.recommendations || []);
      addNotification('Career Matches Updated', 'Generated personalized career recommendations.');
    } catch (err) {
      setError(err.message);
    } finally {
      setRunning(false);
    }
  }

  async function handleStartRoadmap(rec) {
    try {
      await apiRequest('/learning/generate', {
        method: 'POST',
        body: JSON.stringify({
          student_id: studentId,
          career_goal: rec.career_title,
          missing_skills: rec.missing_skills,
        }),
      });
      navigate('/learning');
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) return <LoadingState message="Loading career intelligence..." />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Career Recommendation Engine</h1>
        <p className="text-sm text-slate-500">
          Combines your interests, verified skills, academic subjects, and projects to rank best-fit careers.
        </p>
      </div>

      <ErrorBanner error={error} />

      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div>
          <p className="text-xs font-bold uppercase text-slate-400 mb-2">Select Your Interests</p>
          <div className="flex flex-wrap gap-2">
            {INTEREST_OPTIONS.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => toggleInterest(tag)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition ${
                  interests.includes(tag)
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-blue-50'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Project Experience Summary (Optional)
          </label>
          <input
            value={projectSummary}
            onChange={(e) => setProjectSummary(e.target.value)}
            placeholder="e.g. Built a React + Node.js student portal and scikit-learn predictor"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
          />
        </div>

        <button
          onClick={handleGenerate}
          disabled={running}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 transition"
        >
          <Sparkles className="h-4 w-4" />
          {running ? 'Analyzing Profile...' : 'Generate Career Recommendations'}
        </button>
      </div>

      {recommendations.length === 0 ? (
        <EmptyState
          title="No career recommendations yet"
          description="Select your interests above and click Generate Career Recommendations."
        />
      ) : (
        <div className="grid md:grid-cols-2 gap-6">
          {recommendations.map((rec, idx) => (
            <div key={rec.id || idx} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-xl bg-blue-50 text-blue-600">
                      <Compass className="h-5 w-5" />
                    </div>
                    <h3 className="text-lg font-bold text-slate-900">{rec.career_title}</h3>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-blue-100 text-blue-800 text-xs font-extrabold">
                    {rec.match_percentage}% Match
                  </span>
                </div>

                <p className="text-sm text-slate-600 mt-3">{rec.rationale}</p>

                <div className="mt-4 space-y-2">
                  <div>
                    <p className="text-[11px] font-bold uppercase text-emerald-700 mb-1">Matching Skills</p>
                    <div className="flex flex-wrap gap-1.5">
                      {(rec.matching_skills?.length ? rec.matching_skills : ['Foundational skills']).map((s) => (
                        <span key={s} className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-medium">
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase text-amber-700 mb-1">Missing Skills</p>
                    <div className="flex flex-wrap gap-1.5">
                      {(rec.missing_skills || []).map((s) => (
                        <span key={s} className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 text-xs font-medium">
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <button
                onClick={() => handleStartRoadmap(rec)}
                className="mt-5 w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl border border-blue-200 bg-blue-50/70 text-blue-700 text-xs font-bold hover:bg-blue-600 hover:text-white transition"
              >
                Build Personalized Learning Path
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
