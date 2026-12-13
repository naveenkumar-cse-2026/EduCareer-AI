import { z } from 'zod';
import { isSupabaseConfigured } from '../config/env.js';
import { supabaseAdmin } from '../config/supabase.js';
import { demoDb } from '../data/demoStore.js';
import { generateStructuredAI } from './aiService.js';

const AdmissionReplySchema = z.object({
  answer: z.string(),
  language: z.enum(['en', 'ta']),
  sources: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      category: z.string(),
    })
  ),
});

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .split(/[\s,.;:?!()\[\]/"']+/)
    .filter((t) => t.length >= 2);
}

export async function getVerifiedAdmissionDocs(language = null) {
  if (isSupabaseConfigured && supabaseAdmin) {
    let query = supabaseAdmin
      .from('admission_documents')
      .select('id, title, category, language, content, verified')
      .eq('verified', true);
    if (language) {
      query = query.eq('language', language);
    }
    const { data, error } = await query;
    if (!error && data?.length) return data;
  }
  return language
    ? demoDb.admission_documents.filter((d) => d.language === language)
    : demoDb.admission_documents;
}

export async function answerAdmissionQuery({ question, language = 'en' }) {
  const lang = language === 'ta' ? 'ta' : 'en';
  const docs = await getVerifiedAdmissionDocs(lang);
  const queryTokens = tokenize(question);

  // Score verified documents by keyword/category relevance
  const ranked = docs
    .map((doc) => {
      const haystack = `${doc.title} ${doc.category} ${doc.content}`.toLowerCase();
      let score = 0;
      for (const token of queryTokens) {
        if (haystack.includes(token)) score += 2;
      }
      // Boost Tamil/English common intent keywords
      if (
        (question.toLowerCase().includes('course') || question.includes('பாட')) &&
        doc.category === 'courses'
      ) {
        score += 4;
      }
      if (
        (question.toLowerCase().includes('eligib') || question.includes('தகுதி')) &&
        doc.category === 'eligibility'
      ) {
        score += 4;
      }
      if (
        (question.toLowerCase().includes('document') ||
          question.toLowerCase().includes('checklist') ||
          question.includes('ஆவண')) &&
        doc.category === 'checklist'
      ) {
        score += 4;
      }
      if (
        (question.toLowerCase().includes('hostel') ||
          question.toLowerCase().includes('scholar') ||
          question.toLowerCase().includes('fee') ||
          question.includes('விடுதி') ||
          question.includes('உதவி')) &&
        doc.category === 'faq'
      ) {
        score += 4;
      }
      return { doc, score };
    })
    .sort((a, b) => b.score - a.score);

  const topDocs = ranked.slice(0, 2).map((r) => r.doc);
  const contextBlock = topDocs
    .map((d) => `[${d.category.toUpperCase()}] ${d.title}:\n${d.content}`)
    .join('\n\n');

  const prompt = `You are EduCareer AI's Verified Admission Assistant.
Answer the student's question STRICTLY using the verified institutional documents below.
Respond in ${lang === 'ta' ? 'Tamil (தமிழ்)' : 'English'}.
If the answer is not in the verified documents, state clearly that they should contact the Admissions Office rather than inventing facts.

Verified Institutional Documents:
${contextBlock}

Question: ${question}

Return valid JSON matching:
{
  "answer": "clear grounded answer",
  "language": "${lang}",
  "sources": ${JSON.stringify(
    topDocs.map((d) => ({ id: d.id, title: d.title, category: d.category }))
  )}
}`;

  const result = await generateStructuredAI({
    prompt,
    schema: AdmissionReplySchema,
    temperature: 0.2,
    fallbackFn: async () => {
      if (topDocs.length === 0) {
        return {
          answer:
            lang === 'ta'
              ? 'மன்னிக்கவும், இதற்கான தகவல் சரிபார்க்கப்பட்ட ஆவணங்களில் இல்லை. தயவுசெய்து சேர்க்கை அலுவலகத்தைத் தொடர்பு கொள்ளவும்.'
              : 'I could not find this in the verified admission documents. Please contact the Admissions Office.',
          language: lang,
          sources: [],
        };
      }
      const combined = topDocs.map((d) => `• ${d.title}: ${d.content}`).join('\n\n');
      return {
        answer: combined,
        language: lang,
        sources: topDocs.map((d) => ({
          id: d.id,
          title: d.title,
          category: d.category,
        })),
      };
    },
  });

  return result;
}
