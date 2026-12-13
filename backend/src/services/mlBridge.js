import { env } from '../config/env.js';

/**
 * Calls Python scikit-learn microservice for student performance prediction,
 * and falls back transparently to rule-based analytics if the ML server is offline.
 */
export async function predictPerformance({
  attendancePct,
  internalAvg,
  assignmentAvg,
  prevCgpa,
  weakSubjects,
}) {
  const weakCount = weakSubjects.length;
  let mlResult = null;
  let engine = 'rule-based-analytics';

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const resp = await fetch(`${env.mlServiceUrl}/predict`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        attendance_pct: attendancePct,
        internal_avg: internalAvg,
        assignment_avg: assignmentAvg,
        prev_cgpa: prevCgpa,
        weak_subject_count: weakCount,
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (resp.ok) {
      mlResult = await resp.json();
      engine = mlResult.model || 'scikit-learn RandomForest';
    }
  } catch {
    // Fallback to transparent rule-based analytics below
  }

  if (!mlResult) {
    const weighted =
      0.22 * attendancePct +
      0.4 * internalAvg +
      0.18 * assignmentAvg +
      0.2 * (prevCgpa * 10) -
      1.8 * weakCount;
    const clamped = Math.max(15, Math.min(98, weighted));
    const low = Math.max(0, Number((clamped - 5.5).toFixed(1)));
    const high = Math.min(100, Number((clamped + 5.5).toFixed(1)));
    const riskLevel = clamped >= 70 ? 'low' : clamped >= 52 ? 'moderate' : 'high';

    mlResult = {
      model: 'Rule-Based Weighted Analytics (ML service offline fallback)',
      estimated_score_point: Number(clamped.toFixed(1)),
      estimated_score_range: [low, high],
      estimated_cgpa_range: [
        Number((low / 10).toFixed(2)),
        Number((high / 10).toFixed(2)),
      ],
      risk_level: riskLevel,
      feature_importances: {
        internal_avg: 0.4,
        attendance_pct: 0.22,
        prev_cgpa_pct: 0.2,
        assignment_avg: 0.18,
      },
      limitations:
        'Rule-based estimate computed from current attendance, internal marks, assignments, and prior CGPA. Start ml-service for RandomForest predictions.',
    };
  }

  // Generate explainable improvement suggestions
  const suggestions = [];
  if (attendancePct < 75) {
    suggestions.push(
      `Attendance is ${attendancePct.toFixed(1)}% (below 75% threshold). Prioritize attending upcoming classes to avoid exam eligibility risk.`
    );
  }
  if (internalAvg < 60) {
    suggestions.push(
      `Internal assessment average is ${internalAvg.toFixed(1)}%. Schedule weekly revision blocks and solve past internal question papers.`
    );
  }
  if (assignmentAvg < 70) {
    suggestions.push(
      `Assignment completion/score average is ${assignmentAvg.toFixed(1)}%. Submitting pending labs on time can lift internal weightage.`
    );
  }
  for (const subj of weakSubjects) {
    suggestions.push(
      `Focus on ${subj.subject_name} (${subj.subject_code}) — current score ${subj.average_score.toFixed(1)}% is below 60%. Request faculty mentoring.`
    );
  }
  if (suggestions.length === 0) {
    suggestions.push(
      'Strong academic trajectory across attendance and internals. Maintain consistency and channel extra time into capstone projects and technical interviews.'
    );
  }

  return {
    engine,
    ...mlResult,
    explainable_suggestions: suggestions,
  };
}
