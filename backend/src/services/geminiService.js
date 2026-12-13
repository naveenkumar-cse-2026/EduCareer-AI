import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { env, isGeminiConfigured } from '../config/env.js';

const aiClient = isGeminiConfigured
  ? new GoogleGenAI({ apiKey: env.geminiApiKey })
  : null;

function withTimeout(promise, timeoutMs = 15000) {
  return Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error('AI request timed out')), timeoutMs)
    ),
  ]);
}

function isRetryableError(err) {
  const msg = String(err?.message || '').toLowerCase();
  return (
    msg.includes('429') ||
    msg.includes('503') ||
    msg.includes('timeout') ||
    msg.includes('network')
  );
}

async function callGeminiWithRetry({ prompt, temperature, responseMimeType, maxRetries = 2, timeoutMs = 15000 }) {
  let lastErr = null;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await withTimeout(
        aiClient.models.generateContent({
          model: env.geminiModel,
          contents: prompt,
          config: {
            temperature,
            ...(responseMimeType ? { responseMimeType } : {}),
          },
        }),
        timeoutMs
      );
      return response.text?.trim() || '';
    } catch (err) {
      lastErr = err;
      if (attempt < maxRetries && isRetryableError(err)) {
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

/**
 * Plain text generation with input validation, timeout, retries, and Demo Mode fallback.
 */
export async function generateTextAI({ prompt, fallbackFn, temperature = 0.4, timeoutMs = 15000 }) {
  if (!prompt || typeof prompt !== 'string' || prompt.trim().length < 2) {
    throw new Error('Invalid AI prompt input');
  }

  if (!aiClient) {
    const text = await fallbackFn();
    return {
      text: String(text || ''),
      model_used: 'demo-mode',
      is_demo_ai: true,
    };
  }

  try {
    const text = await callGeminiWithRetry({
      prompt: prompt.trim(),
      temperature,
      timeoutMs,
    });
    return {
      text,
      model_used: env.geminiModel,
      is_demo_ai: false,
    };
  } catch (err) {
    console.warn('[GeminiService] Text fallback triggered:', err.message);
    const text = await fallbackFn();
    return {
      text: String(text || ''),
      model_used: 'demo-mode (fallback)',
      is_demo_ai: true,
    };
  }
}

/**
 * Structured JSON generation with Zod validation, timeout, retries, and Demo Mode fallback.
 */
export async function generateStructuredAI({
  prompt,
  schema,
  fallbackFn,
  temperature = 0.3,
  timeoutMs = 15000,
}) {
  if (!prompt || typeof prompt !== 'string' || prompt.trim().length < 2) {
    throw new Error('Invalid AI prompt input');
  }

  if (!aiClient) {
    const fallbackData = await fallbackFn();
    return {
      data: schema.parse(fallbackData),
      model_used: 'demo-mode',
      is_demo_ai: true,
    };
  }

  try {
    const rawText = await callGeminiWithRetry({
      prompt: prompt.trim(),
      temperature,
      responseMimeType: 'application/json',
      timeoutMs,
    });

    const cleaned = (rawText || '{}')
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();

    const parsed = JSON.parse(cleaned);
    const validated = schema.parse(parsed);

    return {
      data: validated,
      model_used: env.geminiModel,
      is_demo_ai: false,
    };
  } catch (err) {
    // Safe logging without exposing secrets
    console.warn('[GeminiService] Structured fallback triggered:', err.message);
    const fallbackData = await fallbackFn();
    return {
      data: schema.parse(fallbackData),
      model_used: 'demo-mode (fallback)',
      is_demo_ai: true,
    };
  }
}

export const ResumeAnalysisSchema = z.object({
  education: z.array(z.string()),
  skills: z.array(z.string()),
  projects: z.array(z.string()),
  experience: z.array(z.string()),
  matched_skills: z.array(z.string()),
  missing_skills: z.array(z.string()),
  match_score: z.number().min(0).max(100),
  strengths: z.array(z.string()),
  improvement_suggestions: z.array(z.string()),
  summary: z.string(),
});

export const CareerRecommendationSchema = z.object({
  recommendations: z.array(
    z.object({
      career_title: z.string(),
      match_percentage: z.number().min(0).max(100),
      matching_skills: z.array(z.string()),
      missing_skills: z.array(z.string()),
      rationale: z.string(),
    })
  ),
});

export const LearningPathSchema = z.object({
  career_goal: z.string(),
  missing_skills: z.array(z.string()),
  stages: z.array(
    z.object({
      stage_number: z.number(),
      title: z.string(),
      duration_weeks: z.number(),
      focus_skills: z.array(z.string()),
      milestones: z.array(
        z.object({
          key: z.string(),
          title: z.string(),
          type: z.enum(['concept', 'exercise', 'project']),
          description: z.string(),
        })
      ),
    })
  ),
});

export const InterviewQuestionsSchema = z.object({
  questions: z.array(
    z.object({
      id: z.string(),
      question: z.string(),
      category: z.string(),
      expected_points: z.array(z.string()),
    })
  ),
});

export const InterviewEvaluationSchema = z.object({
  overall_score: z.number().min(0).max(100),
  rubric: z.object({
    technical_accuracy: z.number().min(0).max(20),
    clarity: z.number().min(0).max(20),
    relevance: z.number().min(0).max(20),
    problem_solving: z.number().min(0).max(20),
    communication: z.number().min(0).max(20),
  }),
  question_feedback: z.array(
    z.object({
      question_id: z.string(),
      score: z.number().min(0).max(100),
      feedback: z.string(),
    })
  ),
  improvement_suggestions: z.array(z.string()),
  summary: z.string(),
  disclaimer: z.string().optional(),
});
