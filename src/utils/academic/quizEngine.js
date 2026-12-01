import { computeRecallSessionStats } from '@/utils/recallUtils';
import { computeNextRevisionPlan } from '@/utils/revisionScheduler';

/**
 * Deterministically creates concept-check MCQ items from topic syllabus metadata
 * when Edge AI is unavailable. All generated questions carry provenance='ai_generated'.
 */
export function buildLocalQuizQuestions({ topics = [], count = 6 } = {}) {
  const usable = (topics || []).filter((t) => t?.title && !t.parent_topic_id);
  if (usable.length === 0) return [];

  const targetCount = Math.max(1, Math.min(12, Number(count || 6)));
  const items = [];

  for (let i = 0; i < targetCount; i += 1) {
    const topic = usable[i % usable.length];
    const subtopics = Array.isArray(topic.subtopics)
      ? topic.subtopics.map((s) => (typeof s === 'string' ? s : s.title)).filter(Boolean)
      : [];
    const objective = Array.isArray(topic.learning_objectives)
      ? topic.learning_objectives[0]
      : '';
    const variant = Math.floor(i / usable.length) % 3;

    let question = '';
    let options = [];
    let correctIndex = 0;
    let explanation = '';

    if (variant === 0 && subtopics.length > 0) {
      const targetSub = subtopics[0];
      const otherTopic = usable.find((t) => t.id !== topic.id)?.title || 'Unrelated Module';
      question = `Which concept directly falls under the "${topic.title}" topic in your syllabus?`;
      options = [
        targetSub,
        `Unrelated concept from ${otherTopic}`,
        'Pure administrative course grading policy',
        'External software installation only',
      ];
      correctIndex = 0;
      explanation = `"${targetSub}" is a listed subtopic inside "${topic.title}".`;
    } else if (variant === 1 && objective) {
      question = `Which learning outcome correctly matches "${topic.title}"?`;
      options = [
        'Only memorizing textbook author biographies',
        objective,
        'Skipping problem-solving and derivations',
        'Ignoring syllabus prerequisites',
      ];
      correctIndex = 1;
      explanation = `This matches the topic's learning objective: "${objective}".`;
    } else {
      const tType = topic.topic_type || 'Theory';
      const rightStrategy =
        tType === 'Numerical'
          ? 'Understand formula constraints, solve worked examples, and verify units'
          : tType === 'Programming'
            ? 'Trace control flow, implement code, and test boundary edge cases'
            : tType === 'Practical'
              ? 'Review procedure, perform experiment, and analyze observed results'
              : 'Map core definitions, explain mechanisms in your own words, and use active recall';

      question = `What is the primary study strategy recommended for "${topic.title}" (${tType}, ${
        topic.difficulty || 'Medium'
      })?`;
      options = [
        'Passive re-reading once without recall testing',
        rightStrategy,
        'Memorizing question numbers without understanding',
        'Waiting until the night before the exam to begin',
      ];
      correctIndex = 1;
      explanation = `${tType} topics require ${rightStrategy.toLowerCase()}.`;
    }

    items.push({
      id: `local-quiz-${topic.id || i}-${i}`,
      topic_id: topic.id || '',
      topic_title: topic.title,
      question,
      options,
      correct_index: correctIndex,
      explanation,
      difficulty: topic.difficulty || 'Medium',
      provenance: 'ai_generated',
    });
  }

  return items;
}

/**
 * Evaluates a submitted quiz attempt and computes mastery, confidence, weakness flags,
 * and next spaced-revision adaptations per topic.
 */
export function evaluateQuizAttempt({
  questions = [],
  selectedAnswers = {},
  topicsById = {},
  examDate = null,
  baseDate = new Date(),
} = {}) {
  const gradedQuestions = questions.map((q) => {
    const chosenIndex = selectedAnswers[q.id];
    const isCorrect =
      typeof chosenIndex === 'number' && chosenIndex === Number(q.correct_index);
    return {
      ...q,
      chosen_index: typeof chosenIndex === 'number' ? chosenIndex : null,
      is_correct: isCorrect,
    };
  });

  const totalQuestions = gradedQuestions.length;
  const correctCount = gradedQuestions.filter((q) => q.is_correct).length;
  const scorePct =
    totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

  // Group responses by topic_id for mastery & revision updates
  const grouped = {};
  for (const q of gradedQuestions) {
    if (!q.topic_id) continue;
    if (!grouped[q.topic_id]) {
      grouped[q.topic_id] = {
        topicId: q.topic_id,
        topicTitle: q.topic_title || topicsById[q.topic_id]?.title || 'Topic',
        responses: [],
      };
    }
    grouped[q.topic_id].responses.push({ recalled: q.is_correct });
  }

  const topicUpdates = Object.values(grouped).map((entry) => {
    const topicRecord = topicsById[entry.topicId] || {};
    const stats = computeRecallSessionStats(entry.responses);
    const accuracy = stats.recallAccuracy ?? 0;
    const isHard = topicRecord.difficulty === 'Hard';
    const suggestedConfidence =
      isHard && stats.suggestedConfidence > 1 && accuracy < 80
        ? stats.suggestedConfidence - 1
        : stats.suggestedConfidence;

    const nextRevisionPlan = computeNextRevisionPlan({
      currentStage:
        accuracy < 60
          ? 0
          : Number(topicRecord.revision_stage || 0),
      confidenceRating: suggestedConfidence,
      examDate,
      baseDate,
    });

    return {
      topicId: entry.topicId,
      topicTitle: entry.topicTitle,
      totalAnswered: stats.totalAnswered,
      correctCount: stats.recalledCount,
      accuracy,
      suggestedConfidence,
      needsRevisionFlag: accuracy < 60,
      isWeak: accuracy < 70,
      nextRevisionDate: nextRevisionPlan.nextRevisionDate,
      nextStage: nextRevisionPlan.nextStage,
      completedCycle: nextRevisionPlan.completedCycle,
    };
  });

  const weakTopics = topicUpdates.filter((t) => t.isWeak);

  return {
    totalQuestions,
    correctCount,
    scorePct,
    gradedQuestions,
    topicUpdates,
    weakTopics,
  };
}
