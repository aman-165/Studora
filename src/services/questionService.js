import { supabase } from '@/lib/supabase';
import { completeTopicRevision } from '@/services/subjectService';
import { throwServiceError } from '@/utils/errorHandler';
import {
  computeRecallSessionStats,
  validateQuestionPayload,
} from '@/utils/recallUtils';
import { assertServiceReady } from '@/utils/validation';

const PROVENANCE_QUESTION_KEYS = [
  'unit_id',
  'source_type',
  'source_reference',
  'source_document_id',
];

function stripProvenanceFields(row = {}) {
  const next = { ...row };
  for (const key of PROVENANCE_QUESTION_KEYS) delete next[key];
  return next;
}

function isMissingColumnError(error) {
  const msg = String(error?.message || '').toLowerCase();
  return (
    error?.code === '42703' ||
    error?.code === 'PGRST204' ||
    msg.includes('schema cache') ||
    (msg.includes('column') && msg.includes('does not exist'))
  );
}

function isMissingTableError(error) {
  const msg = String(error?.message || '').toLowerCase();
  return (
    error?.code === '42P01' ||
    error?.code === 'PGRST205' ||
    (msg.includes('relation') && msg.includes('does not exist')) ||
    msg.includes('could not find the table')
  );
}

function throwQuestionTableGuidance(error, fallback) {
  if (isMissingTableError(error)) {
    throw new Error(
      'Question Bank table is missing in Supabase. Run 006_question_bank_and_recall.sql (or ALL_IN_ONE_SETUP.sql) in Supabase SQL Editor.'
    );
  }
  throwServiceError(error, fallback);
}

export async function fetchTopicQuestions(userId, { subjectId, topicId } = {}) {
  assertServiceReady(supabase, userId);

  const runSelect = (cols) => {
    let q = supabase
      .from('topic_questions')
      .select(cols)
      .eq('user_id', userId)
      .order('last_practiced_at', { ascending: true, nullsFirst: true })
      .order('created_at', { ascending: false })
      .limit(200);

    if (subjectId) q = q.eq('subject_id', subjectId);
    if (topicId) q = q.eq('topic_id', topicId);
    return q;
  };

  let { data, error } = await runSelect(
    'id, subject_id, unit_id, topic_id, question_text, answer_text, question_type, difficulty, marks, tags, source_type, source_reference, source_document_id, practice_count, correct_count, last_practiced_at, last_mistake_note, created_at'
  );

  if (error && isMissingColumnError(error)) {
    ({ data, error } = await runSelect(
      'id, subject_id, topic_id, question_text, answer_text, question_type, difficulty, marks, tags, practice_count, correct_count, last_practiced_at, last_mistake_note, created_at'
    ));
  }

  if (error) {
    throwQuestionTableGuidance(error, 'Failed to load questions.');
  }

  return data || [];
}

export async function createTopicQuestion(userId, payload) {
  assertServiceReady(supabase, userId);
  const clean = validateQuestionPayload(payload);

  let { data, error } = await supabase
    .from('topic_questions')
    .insert({
      user_id: userId,
      ...clean,
    })
    .select()
    .single();

  if (error && (isMissingColumnError(error) || error.code === '23503')) {
    ({ data, error } = await supabase
      .from('topic_questions')
      .insert({
        user_id: userId,
        ...stripProvenanceFields(clean),
      })
      .select()
      .single());
  }

  if (error) throwQuestionTableGuidance(error, 'Failed to save question.');
  return data;
}

export async function bulkInsertTopicQuestions(userId, rows = []) {
  assertServiceReady(supabase, userId);
  if (!rows.length) return [];

  const cleanRows = rows.map((row) => ({
    user_id: userId,
    ...validateQuestionPayload(row),
  }));

  let { data, error } = await supabase
    .from('topic_questions')
    .insert(cleanRows)
    .select('id, question_text, source_type');

  if (error && (isMissingColumnError(error) || error.code === '23503')) {
    ({ data, error } = await supabase
      .from('topic_questions')
      .insert(cleanRows.map((r) => stripProvenanceFields(r)))
      .select('id, question_text'));
  }

  if (error) {
    throwQuestionTableGuidance(error, 'Failed to save extracted questions.');
  }
  return data || [];
}

export async function deleteTopicQuestion(questionId, userId) {
  assertServiceReady(supabase, userId);
  const { error } = await supabase
    .from('topic_questions')
    .delete()
    .eq('id', questionId)
    .eq('user_id', userId);

  if (error) throwServiceError(error, 'Failed to delete question.');
}

/**
 * Persists per-question active recall practice stats and advances
 * spaced revision + recall accuracy on the topic.
 */
export async function recordRecallPractice(
  userId,
  {
    topic,
    questions = [],
    responses = [],
    confidenceRating = 3,
    examDate = null,
  } = {}
) {
  assertServiceReady(supabase, userId);

  const questionById = {};
  for (const q of questions) questionById[q.id] = q;

  const nowIso = new Date().toISOString();
  const responseList = responses.filter((r) => typeof r?.recalled === 'boolean');

  if (responseList.length > 0) {
    await Promise.all(
      responseList.map(async (resp) => {
        const current = questionById[resp.questionId];
        if (!current) return;
        const nextPractice = Number(current.practice_count || 0) + 1;
        const nextCorrect =
          Number(current.correct_count || 0) + (resp.recalled ? 1 : 0);

        const { error } = await supabase
          .from('topic_questions')
          .update({
            practice_count: nextPractice,
            correct_count: nextCorrect,
            last_practiced_at: nowIso,
            last_mistake_note:
              resp.mistakeNote !== undefined
                ? String(resp.mistakeNote).trim().slice(0, 500)
                : current.last_mistake_note || '',
          })
          .eq('id', current.id)
          .eq('user_id', userId);

        if (error) throwServiceError(error, 'Failed to update practice statistics.');
      })
    );
  }

  const stats = computeRecallSessionStats(responseList);
  const resolvedConfidence = Math.min(
    5,
    Math.max(
      1,
      Math.round(Number(confidenceRating || stats.suggestedConfidence || 3))
    )
  );
  const recallAccuracy =
    stats.recallAccuracy !== null
      ? stats.recallAccuracy
      : Math.round((resolvedConfidence / 5) * 100);

  const revisionResult = await completeTopicRevision(topic, {
    confidenceRating: resolvedConfidence,
    examDate,
  });

  // Update recall_accuracy on topics gracefully if migration 006 column is present
  if (topic?.id) {
    await supabase
      .from('topics')
      .update({ recall_accuracy: recallAccuracy })
      .eq('id', topic.id);
  }

  return {
    ...revisionResult,
    stats: { ...stats, recallAccuracy, confidenceUsed: resolvedConfidence },
  };
}
