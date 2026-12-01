/**
 * Compares recorded study session durations against estimated topic durations
 * to calibrate future time suggestions without overwriting user edits.
 */
export function computeStudentPaceProfile(sessions = [], topics = []) {
  const topicById = {};
  for (const t of topics) {
    if (t?.id) topicById[t.id] = t;
  }

  let matchedCount = 0;
  let totalActual = 0;
  let totalEstimated = 0;

  for (const s of sessions) {
    if (!s || (!s.completed && s.status !== 'Completed')) continue;
    if (!s.topic_id) continue;
    const topic = topicById[s.topic_id];
    const actual = Number(s.duration || 0);
    const est = Number(topic?.estimated_duration || 0);
    if (actual <= 0 || est <= 0) continue;

    matchedCount += 1;
    totalActual += actual;
    totalEstimated += est;
  }

  if (matchedCount < 2 || totalEstimated <= 0) {
    return {
      paceMultiplier: 1.0,
      sampleCount: matchedCount,
      avgActualMinutes: matchedCount ? Math.round(totalActual / matchedCount) : null,
      avgEstimatedMinutes: matchedCount ? Math.round(totalEstimated / matchedCount) : null,
      summary: 'Using syllabus baseline estimates (log 2+ topic sessions to calibrate pace).',
    };
  }

  const rawRatio = totalActual / totalEstimated;
  const paceMultiplier = Number(Math.max(0.7, Math.min(1.45, rawRatio)).toFixed(2));
  const avgActualMinutes = Math.round(totalActual / matchedCount);
  const avgEstimatedMinutes = Math.round(totalEstimated / matchedCount);

  let summary = 'Your logged sessions closely match your initial topic estimates.';
  if (paceMultiplier >= 1.15) {
    summary = `Your sessions average ${Math.round((paceMultiplier - 1) * 100)}% longer than estimated — suggestions scaled up slightly.`;
  } else if (paceMultiplier <= 0.88) {
    summary = `You finish topics ~${Math.round((1 - paceMultiplier) * 100)}% faster than estimated — suggestions trimmed for efficiency.`;
  }

  return {
    paceMultiplier,
    sampleCount: matchedCount,
    avgActualMinutes,
    avgEstimatedMinutes,
    summary,
  };
}

/**
 * Computes suggested session duration factoring topic base estimate, topic type,
 * student pace calibration, exam urgency, and current energy level.
 */
export function estimateAdaptiveTopicMinutes(
  topic,
  { paceMultiplier = 1.0, energyLevel = 'Medium', daysRemaining = null } = {}
) {
  const baseMinutes = Math.max(15, Number(topic?.estimated_duration || 35));
  let factor = Number(paceMultiplier || 1.0);

  if (topic?.difficulty === 'Hard') factor *= 1.1;
  if (topic?.topic_type === 'Numerical' || topic?.topic_type === 'Programming') {
    factor *= 1.05;
  }
  if (daysRemaining !== null && daysRemaining >= 0 && daysRemaining <= 4) {
    factor *= 1.05;
  }

  if (energyLevel === 'Low') factor *= 0.72;
  else if (energyLevel === 'High') factor *= 1.12;

  const rounded = Math.round((baseMinutes * factor) / 5) * 5;
  const estimatedMinutes =
    energyLevel === 'Low'
      ? Math.max(15, Math.min(35, rounded))
      : Math.max(20, Math.min(75, rounded));

  return {
    estimatedMinutes,
    baseMinutes,
    adjustedByPace: Math.abs(Number(paceMultiplier || 1) - 1) >= 0.08,
  };
}
