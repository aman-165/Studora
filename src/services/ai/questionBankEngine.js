import { supabase } from '@/lib/supabase';
import {
  processAndStoreAcademicInput,
  updateAcademicDocumentResult,
} from '@/services/ai/documentProcessingService';
import {
  buildLocalPracticeQuestions,
  extractQuestionsDeterministically,
} from '@/utils/academic/questionExtractor';
import { QUESTION_TYPES } from '@/utils/recallUtils';

function normalizeQuestionList(rawList = [], { subjectId, units = [], forcedSourceType, sourceLabel = '', documentRecordId = null }) {
  const topics = units.flatMap((u) =>
    (u.topics || []).map((t) => ({ ...t, unit_id: u.id }))
  );

  return rawList
    .map((q, idx) => {
      const text = String(q?.question_text || '').trim();
      if (!text) return null;

      const matchedTitle = String(q?.matched_topic_title || '').trim().toLowerCase();
      const matchedTopic =
        topics.find((t) => t.id === q.topic_id) ||
        topics.find((t) => matchedTitle && t.title.toLowerCase().includes(matchedTitle)) ||
        null;

      return {
        tempId: q.tempId || `q-${idx + 1}-${Date.now()}`,
        subject_id: subjectId,
        unit_id: q.unit_id || matchedTopic?.unit_id || null,
        topic_id: matchedTopic?.id || q.topic_id || null,
        matchedTopicTitle: matchedTopic?.title || q.matchedTopicTitle || '',
        question_text: text.slice(0, 2000),
        answer_text: String(q?.answer_text || '').trim().slice(0, 4000),
        question_type: QUESTION_TYPES.includes(q?.question_type)
          ? q.question_type
          : 'Short Answer',
        difficulty: ['Easy', 'Medium', 'Hard'].includes(q?.difficulty)
          ? q.difficulty
          : 'Medium',
        marks: Math.min(100, Math.max(1, Math.round(Number(q?.marks || 5)))),
        tags: String(q?.tags || '').trim().slice(0, 200),
        source_type: forcedSourceType,
        source_reference: q.source_reference || sourceLabel,
        source_document_id: documentRecordId || null,
        selected: true,
      };
    })
    .filter(Boolean);
}

/**
 * Extracts past-paper / document questions (`source_type: 'extracted'`).
 */
export async function extractQuestionsFromExamDocument({
  userId,
  subject,
  file = null,
  pastedText = '',
  sourceLabel = '',
  onProgress,
  signal,
}) {
  if (!subject?.id) throw new Error('Select a subject first.');

  const processed = await processAndStoreAcademicInput({
    userId,
    file,
    pastedText,
    documentKind: 'exam_paper',
    onProgress,
    signal,
  });

  if (!processed.text && !processed.ocrImageBase64) {
    throw new Error('No readable exam text or image could be extracted.');
  }

  onProgress?.('analyzing', 'Extracting and classifying questions from source...');

  const topicTitles = (subject.units || [])
    .flatMap((u) => u.topics || [])
    .map((t) => t.title)
    .filter(Boolean);

  let mode = 'local_fallback';
  let rawQuestions = [];

  if (supabase) {
    try {
      const { data, error } = await supabase.functions.invoke('academic-ai', {
        body: {
          action: 'extract_questions',
          text: processed.text.slice(0, 70000),
          imageBase64: processed.ocrImageBase64 || undefined,
          mimeType: processed.ocrMimeType || undefined,
          topicTitles,
        },
      });
      if (!error && Array.isArray(data?.data?.questions)) {
        rawQuestions = data.data.questions;
        mode = 'ai';
      }
    } catch {
      // Fall back cleanly below.
    }
  }

  const label = sourceLabel.trim() || file?.name || 'Uploaded exam paper';
  if (rawQuestions.length === 0) {
    if (!processed.text && processed.ocrImageBase64) {
      throw new Error(
        'Scanned exam paper OCR requires configuring GEMINI_API_KEY or OPENAI_API_KEY on the academic-ai Edge Function.'
      );
    }
    rawQuestions = extractQuestionsDeterministically(processed.text, {
      subjectId: subject.id,
      units: subject.units || [],
      sourceLabel: label,
    });
  }

  const normalized = normalizeQuestionList(rawQuestions, {
    subjectId: subject.id,
    units: subject.units || [],
    forcedSourceType: 'extracted',
    sourceLabel: label,
    documentRecordId: processed.documentRecordId,
  });

  if (processed.documentRecordId) {
    await updateAcademicDocumentResult(processed.documentRecordId, userId, {
      status: 'ready',
      structuredPayload: { questionsCount: normalized.length },
      subjectId: subject.id,
    });
  }

  return {
    questions: normalized,
    mode,
    documentRecordId: processed.documentRecordId,
  };
}

/**
 * Generates study practice questions (`source_type: 'ai_generated'`).
 * Never presents generated prompts as official university exam questions.
 */
export async function generatePracticeQuestionsForTopic({
  topic,
  subjectId,
  subjectName = '',
  count = 4,
}) {
  if (!topic?.title || !subjectId) {
    throw new Error('Topic and subject details are required.');
  }

  let mode = 'local_fallback';
  let rawQuestions = [];

  if (supabase) {
    try {
      const contextText = [
        `Subject: ${subjectName}`,
        `Topic: ${topic.title}`,
        `Type: ${topic.topic_type || 'Theory'}`,
        `Difficulty: ${topic.difficulty || 'Medium'}`,
        topic.description ? `Description: ${topic.description}` : '',
        topic.learning_objectives?.length
          ? `Objectives: ${topic.learning_objectives.join('; ')}`
          : '',
      ]
        .filter(Boolean)
        .join('\n');

      const { data, error } = await supabase.functions.invoke('academic-ai', {
        body: {
          action: 'generate_practice_questions',
          text: contextText,
          count,
        },
      });
      if (!error && Array.isArray(data?.data?.questions)) {
        rawQuestions = data.data.questions;
        mode = 'ai';
      }
    } catch {
      // Fallback below.
    }
  }

  const label = `AI Practice Question (${subjectName || topic.title} — not an official exam paper)`;
  if (rawQuestions.length === 0) {
    rawQuestions = buildLocalPracticeQuestions({
      topic,
      subjectId,
      subjectName,
      count,
    });
  }

  const normalized = normalizeQuestionList(rawQuestions, {
    subjectId,
    units: [{ id: topic.unit_id || null, topics: [topic] }],
    forcedSourceType: 'ai_generated',
    sourceLabel: label,
  });

  return { questions: normalized, mode };
}
