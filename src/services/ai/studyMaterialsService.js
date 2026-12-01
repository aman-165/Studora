import { supabase } from '@/lib/supabase';
import {
  processAndStoreAcademicInput,
  updateAcademicDocumentResult,
} from '@/services/ai/documentProcessingService';
import { buildLocalStudyMaterial } from '@/utils/academic/studyMaterialBuilder';
import { throwServiceError } from '@/utils/errorHandler';
import { assertServiceReady } from '@/utils/validation';

function isMissingMaterialsTable(error) {
  const msg = String(error?.message || '').toLowerCase();
  return (
    error?.code === '42P01' ||
    error?.code === 'PGRST205' ||
    (msg.includes('relation') && msg.includes('does not exist')) ||
    msg.includes('could not find the table')
  );
}

function getLocalMaterialsKey(userId, topicId) {
  return `exam-tracker-topic-materials-${userId}-${topicId}`;
}

function readLocalMaterials(userId, topicId) {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = JSON.parse(
      window.localStorage.getItem(getLocalMaterialsKey(userId, topicId)) || '[]'
    );
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function writeLocalMaterials(userId, topicId, list) {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      getLocalMaterialsKey(userId, topicId),
      JSON.stringify(list)
    );
  } catch {
    // Ignore quota errors.
  }
}

export async function fetchTopicMaterials(userId, topicId) {
  assertServiceReady(supabase, userId);

  const { data, error } = await supabase
    .from('topic_study_materials')
    .select(
      'id, subject_id, topic_id, source_document_id, material_type, title, content, structured_items, provenance, created_at, updated_at'
    )
    .eq('user_id', userId)
    .eq('topic_id', topicId)
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) {
    if (isMissingMaterialsTable(error)) {
      return {
        items: readLocalMaterials(userId, topicId),
        storageMode: 'local_fallback',
      };
    }
    throwServiceError(error, 'Failed to load study materials.');
  }

  return {
    items: data || [],
    storageMode: 'supabase',
  };
}

export async function generateAndSaveTopicMaterial({
  userId,
  subjectId,
  subjectName = '',
  topic,
  materialType = 'short_notes',
  sourceFile = null,
  sourceText = '',
  signal,
}) {
  assertServiceReady(supabase, userId);
  if (!topic?.id || !subjectId) {
    throw new Error('Topic and subject IDs are required.');
  }

  let resolvedSourceText = String(sourceText || '').trim();
  let sourceDocId = null;

  if (sourceFile || resolvedSourceText) {
    const processed = await processAndStoreAcademicInput({
      userId,
      file: sourceFile,
      pastedText: resolvedSourceText,
      documentKind: 'notes',
      signal,
    });
    resolvedSourceText = processed.text || resolvedSourceText;
    sourceDocId = processed.documentRecordId;
  }

  let generated = null;
  if (supabase) {
    try {
      const subtopics = (topic.subtopics || []).map((s) =>
        typeof s === 'string' ? s : s.title
      );
      const topicContext = [
        `Subject: ${subjectName}`,
        `Topic: ${topic.title}`,
        `Type: ${topic.topic_type || 'Theory'}`,
        topic.description ? `Description: ${topic.description}` : '',
        subtopics.length ? `Subtopics: ${subtopics.join(', ')}` : '',
        topic.learning_objectives?.length
          ? `Objectives: ${topic.learning_objectives.join('; ')}`
          : '',
      ]
        .filter(Boolean)
        .join('\n');

      const { data, error } = await supabase.functions.invoke('academic-ai', {
        body: {
          action: 'generate_study_material',
          materialType,
          text: topicContext,
          sourceText: resolvedSourceText.slice(0, 40000) || undefined,
        },
      });

      if (!error && data?.data?.content) {
        generated = {
          title: String(data.data.title || topic.title).slice(0, 180),
          content: String(data.data.content || ''),
          structured_items: Array.isArray(data.data.structured_items)
            ? data.data.structured_items
            : [],
          provenance: resolvedSourceText ? 'source_based' : 'ai_generated',
        };
      }
    } catch {
      // Fallback cleanly below.
    }
  }

  if (!generated) {
    generated = buildLocalStudyMaterial({
      topic,
      subjectName,
      materialType,
      sourceText: resolvedSourceText,
    });
  }

  const { data, error } = await supabase
    .from('topic_study_materials')
    .insert({
      user_id: userId,
      subject_id: subjectId,
      topic_id: topic.id,
      source_document_id: sourceDocId,
      material_type: materialType,
      title: generated.title,
      content: generated.content,
      structured_items: generated.structured_items || [],
      provenance: generated.provenance,
    })
    .select()
    .single();

  if (error) {
    if (isMissingMaterialsTable(error)) {
      const localRecord = {
        id: `local-mat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        user_id: userId,
        subject_id: subjectId,
        topic_id: topic.id,
        source_document_id: sourceDocId,
        material_type: materialType,
        title: generated.title,
        content: generated.content,
        structured_items: generated.structured_items || [],
        provenance: generated.provenance,
        created_at: new Date().toISOString(),
        _localOnly: true,
      };
      const existing = readLocalMaterials(userId, topic.id);
      writeLocalMaterials(userId, topic.id, [localRecord, ...existing]);
      return localRecord;
    }
    throwServiceError(error, 'Failed to save generated study material.');
  }

  if (sourceDocId) {
    await updateAcademicDocumentResult(sourceDocId, userId, {
      status: 'applied',
      subjectId,
    });
  }

  return data;
}

export async function updateTopicMaterial(userId, materialId, { title, content, topicId }) {
  assertServiceReady(supabase, userId);

  if (String(materialId).startsWith('local-mat-') && topicId) {
    const updatedList = readLocalMaterials(userId, topicId).map((m) =>
      m.id === materialId
        ? { ...m, title: String(title || '').trim(), content: String(content || '') }
        : m
    );
    writeLocalMaterials(userId, topicId, updatedList);
    return updatedList.find((m) => m.id === materialId);
  }

  const { data, error } = await supabase
    .from('topic_study_materials')
    .update({
      title: String(title || '').trim().slice(0, 180),
      content: String(content || ''),
    })
    .eq('id', materialId)
    .eq('user_id', userId)
    .select()
    .single();

  if (error) {
    throwServiceError(error, 'Failed to update study material.');
  }

  return data;
}

export async function deleteTopicMaterial(userId, materialId, topicId = null) {
  assertServiceReady(supabase, userId);

  if (String(materialId).startsWith('local-mat-') && topicId) {
    const next = readLocalMaterials(userId, topicId).filter((m) => m.id !== materialId);
    writeLocalMaterials(userId, topicId, next);
    return;
  }

  const { error } = await supabase
    .from('topic_study_materials')
    .delete()
    .eq('id', materialId)
    .eq('user_id', userId);

  if (error) {
    throwServiceError(error, 'Failed to delete study material.');
  }
}
