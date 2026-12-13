import { CheckCircle, Download, FileText, Sparkles, UploadCloud, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { EmptyState, ErrorBanner, LoadingState } from '../components/StateViews';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../services/api';

export function ResumePage() {
  const { user, addNotification } = useAuth();
  const toast = useToast();
  const [studentId, setStudentId] = useState(user.student_id || '');
  const [resumes, setResumes] = useState([]);
  const [activeReport, setActiveReport] = useState(null);
  const [targetRole, setTargetRole] = useState('Full-Stack Software Engineer');
  const [jobDesc, setJobDesc] = useState('');
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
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
          const res = await apiRequest(`/resumes/student/${sid}`);
          setResumes(res.resumes || []);
          setActiveReport(res.resumes?.[0] || null);
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    init();
  }, [user]);

  async function handleUpload(e) {
    e.preventDefault();
    if (!file) {
      setError('Please select a PDF resume file.');
      return;
    }
    setError('');
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('resume', file);
      formData.append('student_id', studentId);
      formData.append('target_job_role', targetRole);
      formData.append('job_description', jobDesc);

      const res = await apiRequest('/resumes/upload', {
        method: 'POST',
        body: formData,
      });
      setResumes((prev) => [res.resume, ...prev]);
      setActiveReport(res.resume);
      setFile(null);
      addNotification('Resume Analyzed', `Match score: ${res.resume.match_score}% for ${targetRole}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  }

  async function handleDownload(resumeId) {
    try {
      const res = await apiRequest(`/resumes/${resumeId}/download`);
      if (res.download_url) {
        window.open(res.download_url, '_blank', 'noopener,noreferrer');
        return;
      }
      const blob = new Blob([res.extracted_text || 'No text available'], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = res.file_name || 'resume-extracted.txt';
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Downloaded resume text summary.');
    } catch (err) {
      toast.error(err.message);
    }
  }

  if (loading) return <LoadingState message="Loading resume workspace..." />;

  const report = activeReport?.analysis_report;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#172554]">Resume Analyzer</h1>
        <p className="text-sm text-slate-500">
          Your resume is ready for review. Upload a PDF to compare skills against a target role.
        </p>
      </div>

      <ErrorBanner error={error} />

      <div className="grid lg:grid-cols-3 gap-6">
        <form onSubmit={handleUpload} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4 h-fit">
          <h2 className="text-base font-bold text-slate-900">Upload &amp; Analyze PDF</h2>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Target Job Role</label>
            <input
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Job Description (Optional)</label>
            <textarea
              rows={4}
              value={jobDesc}
              onChange={(e) => setJobDesc(e.target.value)}
              placeholder="Paste job requirements (e.g., React, Node.js, SQL, Docker, REST APIs)..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">PDF Resume (Max 5 MB)</label>
            <label className="flex flex-col items-center justify-center p-5 border-2 border-dashed border-blue-200 rounded-2xl bg-blue-50/40 cursor-pointer hover:bg-blue-50 transition">
              <UploadCloud className="h-7 w-7 text-blue-600 mb-2" />
              <span className="text-xs font-medium text-slate-700">
                {file ? file.name : 'Click to choose PDF file'}
              </span>
              <input
                type="file"
                accept="application/pdf"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={uploading}
            className="w-full py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 transition"
          >
            {uploading ? 'Extracting & Analyzing...' : 'Analyze Resume'}
          </button>

          {resumes.length > 0 && (
            <div className="pt-4 border-t border-slate-100">
              <p className="text-xs font-bold uppercase text-slate-400 mb-2">Previous Uploads</p>
              <div className="space-y-2">
                {resumes.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setActiveReport(r)}
                    className={`w-full text-left p-2.5 rounded-xl text-xs border transition ${
                      activeReport?.id === r.id ? 'border-blue-500 bg-blue-50' : 'border-slate-100 hover:bg-slate-50'
                    }`}
                  >
                    <p className="font-semibold text-slate-800 truncate">{r.file_name}</p>
                    <p className="text-slate-500">{r.target_job_role} • Match: {r.match_score}%</p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </form>

        <div className="lg:col-span-2">
          {!report ? (
            <EmptyState
              title="No resume analyzed yet"
              description="Upload a text-based PDF resume on the left to see extracted skills, job match score, and actionable suggestions."
            />
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600">
                    <FileText className="h-6 w-6" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">{activeReport.file_name}</h2>
                    <p className="text-xs text-slate-500">
                      Target: {activeReport.target_job_role}
                      {report.is_demo_ai && ' • Demo AI Mode'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="text-xs font-semibold uppercase text-slate-400">JD Match Score</p>
                    <p className="text-3xl font-extrabold text-blue-600">{report.match_score}%</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDownload(activeReport.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="h-4 w-4" />
                    Download
                  </button>
                </div>
              </div>

              <p className="text-sm text-slate-700 bg-slate-50 p-4 rounded-xl">{report.summary}</p>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/40">
                  <p className="text-xs font-bold uppercase text-emerald-700 mb-2 flex items-center gap-1.5">
                    <CheckCircle className="h-4 w-4" /> Matched Skills
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {(report.matched_skills?.length ? report.matched_skills : report.skills || []).map((s) => (
                      <span key={s} className="px-2.5 py-1 rounded-full bg-white border border-emerald-200 text-xs font-medium text-emerald-800">
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/40">
                  <p className="text-xs font-bold uppercase text-amber-700 mb-2 flex items-center gap-1.5">
                    <XCircle className="h-4 w-4" /> Missing Skills
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {(report.missing_skills?.length ? report.missing_skills : ['None detected']).map((s) => (
                      <span key={s} className="px-2.5 py-1 rounded-full bg-white border border-amber-200 text-xs font-medium text-amber-800">
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-xl bg-slate-50">
                  <p className="font-bold text-slate-800 mb-2">Extracted Education</p>
                  <ul className="list-disc list-inside space-y-1 text-slate-600">
                    {(report.education || []).map((item, i) => <li key={i}>{item}</li>)}
                  </ul>
                </div>
                <div className="p-4 rounded-xl bg-slate-50">
                  <p className="font-bold text-slate-800 mb-2">Extracted Projects</p>
                  <ul className="list-disc list-inside space-y-1 text-slate-600">
                    {(report.projects || []).map((item, i) => <li key={i}>{item}</li>)}
                  </ul>
                </div>
              </div>

              <div>
                <p className="text-xs font-bold uppercase text-slate-500 mb-2 flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-blue-600" /> Improvement Suggestions
                </p>
                <ul className="space-y-2">
                  {(report.improvement_suggestions || []).map((tip, i) => (
                    <li key={i} className="p-3 rounded-xl bg-blue-50/50 border border-blue-100 text-sm text-slate-700">
                      {tip}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
