/**
 * Cross-paper Question Bank frequency analyzer & Custom Practice Test assembler.
 * Stage 10: Question Bank Intelligence.
 */

const STOP_WORDS = new Set([
  'the', 'is', 'a', 'an', 'of', 'in', 'on', 'to', 'for', 'and', 'or', 'with',
  'what', 'why', 'how', 'explain', 'define', 'describe', 'write', 'short',
  'note', 'notes', 'discuss', 'compare', 'contrast', 'briefly', 'give', 'list',
]);

function normalizeQuestionTokens(text = '') {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 2 && !STOP_WORDS.has(token));
}

function jaccardSimilarity(tokensA = [], tokensB = []) {
  if (!tokensA.length || !tokensB.length) return 0;
  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  let intersection = 0;
  for (const t of setA) {
    if (setB.has(t)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union > 0 ? intersection / union : 0;
}

/**
 * Analyzes saved questions for a subject to detect recurring questions across
 * papers, provenance breakdown, and high-yield topics.
 */
export function analyzeQuestionBankFrequency(questions = [], topics = []) {
  const topicMap = new Map(topics.map((t) => [t.id, t]));
  const items = questions.map((q) => ({
    ...q,
    _tokens: normalizeQuestionTokens(q.question_text),
  }));

  const clusters = [];
  const assigned = new Set();

  for (let i = 0; i < items.length; i += 1) {
    if (assigned.has(i)) continue;
    const seed = items[i];
    const clusterMembers = [seed];
    assigned.add(i);

    for (let j = i + 1; j < items.length; j += 1) {
      if (assigned.has(j)) continue;
      const candidate = items[j];
      const sim = jaccardSimilarity(seed._tokens, candidate._tokens);
      if (sim >= 0.55) {
        clusterMembers.push(candidate);
        assigned.add(j);
      }
    }

    const totalMarks = clusterMembers.reduce((sum, m) => sum + Number(m.marks || 5), 0);
    const matchedTopic = clusterMembers.find((m) => m.topic_id && topicMap.get(m.topic_id));
    clusters.push({
      representativeText: seed.question_text,
      occurrenceCount: clusterMembers.length,
      avgMarks: Math.round(totalMarks / clusterMembers.length),
      questionType: seed.question_type || 'Short Answer',
      topicId: matchedTopic?.topic_id || seed.topic_id || null,
      topicTitle: matchedTopic ? topicMap.get(matchedTopic.topic_id)?.title : '',
      sources: Array.from(
        new Set(clusterMembers.map((m) => m.source_reference || m.source_type || 'bank').filter(Boolean))
      ),
      questionIds: clusterMembers.map((m) => m.id).filter(Boolean),
    });
  }

  const recurringClusters = clusters
    .filter((c) => c.occurrenceCount >= 2)
    .sort((a, b) => b.occurrenceCount - a.occurrenceCount || b.avgMarks - a.avgMarks);

  // Rank topics by total question weight + frequency
  const topicScores = new Map();
  for (const q of questions) {
    if (!q.topic_id) continue;
    const prev = topicScores.get(q.topic_id) || {
      topicId: q.topic_id,
      topicTitle: topicMap.get(q.topic_id)?.title || 'Topic',
      questionCount: 0,
      totalMarks: 0,
      extractedCount: 0,
    };
    prev.questionCount += 1;
    prev.totalMarks += Number(q.marks || 5);
    if (q.source_type === 'extracted') prev.extractedCount += 1;
    topicScores.set(q.topic_id, prev);
  }

  const highYieldTopics = Array.from(topicScores.values()).sort(
    (a, b) => b.totalMarks - a.totalMarks || b.questionCount - a.questionCount
  );

  const extractedCount = questions.filter((q) => q.source_type === 'extracted').length;
  const aiGeneratedCount = questions.filter((q) => q.source_type === 'ai_generated').length;

  return {
    totalQuestions: questions.length,
    extractedCount,
    aiGeneratedCount,
    recurringCount: recurringClusters.length,
    recurringClusters,
    highYieldTopics,
  };
}

/**
 * Builds a prioritized custom practice test from saved Question Bank entries.
 */
export function buildCustomPracticeTest(
  questions = [],
  { topicIds = [], questionTypes = [], count = 10, prioritizeRecurring = true } = {}
) {
  let pool = [...questions];

  if (topicIds.length > 0) {
    const allowed = new Set(topicIds);
    pool = pool.filter((q) => q.topic_id && allowed.has(q.topic_id));
  }

  if (questionTypes.length > 0) {
    const allowedTypes = new Set(questionTypes);
    pool = pool.filter((q) => allowedTypes.has(q.question_type));
  }

  const recurringIds = new Set();
  if (prioritizeRecurring && pool.length > 1) {
    const analysis = analyzeQuestionBankFrequency(pool);
    for (const cluster of analysis.recurringClusters) {
      for (const qid of cluster.questionIds) recurringIds.add(qid);
    }
  }

  pool.sort((a, b) => {
    const aRec = recurringIds.has(a.id) ? 1 : 0;
    const bRec = recurringIds.has(b.id) ? 1 : 0;
    if (aRec !== bRec) return bRec - aRec;

    const aAcc =
      Number(a.practice_count || 0) > 0
        ? Number(a.correct_count || 0) / Number(a.practice_count)
        : 0.5;
    const bAcc =
      Number(b.practice_count || 0) > 0
        ? Number(b.correct_count || 0) / Number(b.practice_count)
        : 0.5;
    if (aAcc !== bAcc) return aAcc - bAcc; // lower accuracy first

    return Number(b.marks || 5) - Number(a.marks || 5);
  });

  const selected = pool.slice(0, Math.max(1, Number(count || 10)));
  const totalMarks = selected.reduce((sum, q) => sum + Number(q.marks || 5), 0);

  return {
    questions: selected,
    totalMarks,
    recommendedMinutes: Math.max(10, Math.round(totalMarks * 1.5)),
  };
}
