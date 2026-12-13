import { Bot, CheckCircle2, FileCheck, Globe, Send } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ErrorBanner } from '../components/StateViews';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

const QUICK_PROMPTS = {
  en: [
    'What courses and seat intake are offered?',
    'What is the admission eligibility criteria?',
    'List the mandatory admission document checklist.',
    'Are scholarships and hostel facilities available?',
  ],
  ta: [
    'என்னென்ன பொறியியல் பாடப்பிரிவுகள் உள்ளன?',
    'சேர்க்கை தகுதி வரம்புகள் என்ன?',
    'சேர்க்கைக்குத் தேவையான ஆவணங்கள் யாவை?',
    'கல்வி உதவித்தொகை மற்றும் விடுதி வசதி உள்ளதா?',
  ],
};

export function AdmissionPage({ isPublic = false }) {
  const { user } = useAuth();
  const [language, setLanguage] = useState('en');
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: 'Welcome to EduCareer AI Admission Assistant! Ask me about courses, eligibility, document checklists, scholarships, or hostel facilities in English or Tamil.',
      sources: [],
    },
  ]);
  const [docs, setDocs] = useState([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest(`/admission/documents?language=${language}`)
      .then((res) => setDocs(res.documents || []))
      .catch(() => {});
  }, [language]);

  async function askQuestion(textToAsk) {
    const q = (textToAsk || question).trim();
    if (!q) return;
    setError('');
    setMessages((prev) => [...prev, { role: 'user', text: q }]);
    if (!textToAsk) setQuestion('');
    setSending(true);
    try {
      const res = await apiRequest('/admission/chat', {
        method: 'POST',
        body: JSON.stringify({ question: q, language }),
      });
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: res.answer, sources: res.sources || [] },
      ]);
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className={isPublic ? 'min-h-screen bg-slate-50 p-4 md:p-8 max-w-6xl mx-auto space-y-6' : 'space-y-6'}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#172554]">Admission Assistant</h1>
          <p className="text-sm text-slate-500">
            Have a question about admission? Let&apos;s find the answer from verified institutional documents (English &amp; தமிழ்).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
            <button
              onClick={() => setLanguage('en')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                language === 'en' ? 'bg-blue-600 text-white' : 'text-slate-600'
              }`}
            >
              <Globe className="h-3.5 w-3.5" /> English
            </button>
            <button
              onClick={() => setLanguage('ta')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                language === 'ta' ? 'bg-blue-600 text-white' : 'text-slate-600'
              }`}
            >
              தமிழ்
            </button>
          </div>
          {isPublic && !user && (
            <Link
              to="/login"
              className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
            >
              Portal Sign In
            </Link>
          )}
        </div>
      </div>

      <ErrorBanner error={error} />

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Chat Column */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col h-[560px]">
          <div className="p-4 border-b border-slate-100 flex flex-wrap gap-2">
            {QUICK_PROMPTS[language].map((prompt) => (
              <button
                key={prompt}
                onClick={() => askQuestion(prompt)}
                className="px-3 py-1.5 rounded-full bg-blue-50 text-blue-700 text-xs font-medium hover:bg-blue-100 transition"
              >
                {prompt}
              </button>
            ))}
          </div>

          <div className="flex-1 p-4 space-y-4 overflow-y-auto">
            {messages.map((m, idx) => (
              <div key={idx} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] rounded-2xl p-3.5 text-sm whitespace-pre-line ${
                    m.role === 'user'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-800'
                  }`}
                >
                  {m.role === 'assistant' && (
                    <div className="flex items-center gap-1.5 text-xs font-bold text-blue-700 mb-1">
                      <Bot className="h-3.5 w-3.5" /> Verified Admission AI
                    </div>
                  )}
                  <p>{m.text}</p>
                  {m.sources?.length > 0 && (
                    <div className="mt-2 pt-2 border-t border-slate-200/70 flex flex-wrap gap-1.5">
                      {m.sources.map((src) => (
                        <span
                          key={src.id}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white text-[11px] font-medium text-slate-600 border border-slate-200"
                        >
                          <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                          {src.title}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              askQuestion();
            }}
            className="p-4 border-t border-slate-100 flex gap-2"
          >
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={
                language === 'ta'
                  ? 'உங்கள் சேர்க்கை கேள்வியை உள்ளிடவும்...'
                  : 'Ask about courses, eligibility, fees, or documents...'
              }
              className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="submit"
              disabled={sending}
              className="px-4 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 inline-flex items-center gap-1.5"
            >
              <Send className="h-4 w-4" />
              Send
            </button>
          </form>
        </div>

        {/* Verified Knowledge Base Sidebar */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3 h-fit">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <FileCheck className="h-4 w-4 text-blue-600" />
            Verified Institutional Sources ({language.toUpperCase()})
          </h2>
          <div className="space-y-3">
            {docs.map((doc) => (
              <div key={doc.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-[10px] font-bold uppercase text-blue-600">{doc.category}</span>
                <p className="text-xs font-bold text-slate-800 mt-0.5">{doc.title}</p>
                <p className="text-xs text-slate-600 mt-1 line-clamp-4">{doc.content}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
