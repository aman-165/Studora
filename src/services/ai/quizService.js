import { supabase } from '@/lib/supabase';
import {
  buildLocalQuizQuestions,
  evaluateQuizAttempt,
} from '@/utils/academic/quizEngine';
import { toLocalDateString } from '@/utils/dateUtils';
import { assertServiceReady } from '@/utils/validation';

export function collectScopedTopics({
  subjects = [],
  subject = null,
  unit = null,
  topic = null,
  scopeType = 'topic',
} = {}) {
  if (scopeType === 'topic' && topic) {
    return [topic];
  }
  if (scopeType === 'unit' && unit) {
    return (unit.topics || []).filter((t) => !t.parent_topic_id);
  }
  if (scopeType === 'subject' && subject) {
    return (subject.units || [])
      .flatMap((u) => u.topics || [])
      .filter((t) => !t.parent_topic_id);
  }
  return (subjects || [])
    .filter((s) => !s.is_archived)
    .flatMap((s) => (s.units || []).flatMap((u) => u.topics || []))
    .filter((t) => !t.parent_topic_id);
}

export async function generateQuizSession({
  topics = [],
  count = 6,
} = {}) {
  const usable = (topics || []).filter((t) => t?.title && !t.parent_topic_id);
  if (usable.length === 0) {
    throw new Error('No parent topics are available in this scope to generate a quiz.');
  }

  let mode = 'local_fallback';
  let questions = [];

  if (supabase) {
    try {
      const topicSummary = usable
        .slice(0, 25)
        .map(
          (t) =>
            `- [${t.id}] ${t.title} (${t.topic_type || 'Theory'}, ${
              t.difficulty || 'Medium'
            })${t.description ? `: ${t.description}` : ''}`
        )
        .join('\n');

      const { data, error } = await supabase.functions.invoke('academic-ai', {
        body: {
          action: 'generate_quiz',
          text: topicSummary,
          count,
        },
      });

      if (!error && Array.isArray(data?.data?.questions) && data.data.questions.length > 0) {
        questions = data.data.questions
          .map((q, idx) => {
            const options = Array.isArray(q.options) ? q.options.slice(0, 4) : [];
            if (!q.question || options.length < 2) return null;
            const matchedTopic =
              usable.find((t) => t.id === q.topic_id) ||
              usable.find(
                (t) =>
                  q.topic_title &&
                  t.title.toLowerCase().includes(String(q.topic_title).toLowerCase())
              ) ||
              usable[idx % usable.length];

            return {
              id: `ai-quiz-${idx + 1}-${Date.now()}`,
              topic_id: matchedTopic?.id || '',
              topic_title: matchedTopic?.title || q.topic_title || 'Topic',
              question: String(q.question),
              options,
              correct_index: Math.min(
                options.length - 1,
                Math.max(0, Number(q.correct_index || 0))
              ),
              explanation: String(q.explanation || ''),
              difficulty: q.difficulty || 'Medium',
              provenance: 'ai_generated',
            };
          })
          .filter(Boolean);

        if (questions.length > 0) mode = 'ai';
      }
    } catch {
      // Fallback seamlessly below.
    }
  }

  if (questions.length === 0) {
    questions = buildLocalQuizQuestions({ topics: usable, count });
  }

  return { questions, mode };
}

/**
 * Persists quiz evaluation into public.quiz_attempts and adapts assessed topics'
 * recall_accuracy, confidence_rating, revision dates, and Needs Revision status.
 */
export async function submitQuizAttemptAndAdapt({
  userId,
  subjectId = null,
  scopeType = 'topic',
  scopeLabel = '',
  questions = [],
  selectedAnswers = {},
  topicsById = {},
  examDate = null,
} = {}) {
  assertServiceReady(supabase, userId);

  const evaluation = evaluateQuizAttempt({
    questions,
    selectedAnswers,
    topicsById,
    examDate,
  });

  const nowIso = new Date().toISOString();
  const todayStr = toLocalDateString(new Date());

  // Adapt mastery, confidence & spaced revision on each evaluated topic
  await Promise.all(
    evaluation.topicUpdates.map(async (upd) => {
      const updates = {
        confidence_rating: upd.suggestedConfidence,
        revision_stage: upd.nextStage,
        next_revision_date: upd.nextRevisionDate || todayStr,
        last_revised_at: nowIso,
        recall_accuracy: upd.accuracy,
      };
      if (upd.needsRevisionFlag) {
        updates.status = 'Needs Revision';
      }

      const { error } = await supabase
        .from('topics')
        .update(updates)
        .eq('id', upd.topicId);

      // Graceful compatibility if 006/004 columns aren't deployed yet
      if (error && (error.code === '42703' || error.code === 'PGRST204')) {
        const minimal = {};
        if (upd.needsRevisionFlag) minimal.status = 'Needs Revision';
        if (Object.keys(minimal).length > 0) {
          await supabase.from('topics').update(minimal).eq('id', upd.topicId);
        }
      }
    })
  );

  // Best-effort log into quiz_attempts (non-blocking if migration 011 pending)
  try {
    await supabase.from('quiz_attempts').insert({
      user_id: userId,
      subject_id: subjectId || null,
      scope_type: scopeType,
      scope_label: String(scopeLabel || '').slice(0, 180),
      total_questions: evaluation.totalQuestions,
      correct_count: evaluation.correctCount,
      score_pct: evaluation.scorePct,
      weak_topic_ids: evaluation.weakTopics.map((w) => w.topicId),
      questions_payload: evaluation.gradedQuestions.slice(0, 20),
    });
  } catch {
    // Non-fatal if 011_quiz_attempts.sql not yet applied.
  }

  return evaluation;
}
