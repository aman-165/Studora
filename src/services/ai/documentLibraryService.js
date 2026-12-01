import { supabase } from '@/lib/supabase';
import {
  processAndStoreAcademicInput,
  updateAcademicDocumentResult,
} from '@/services/ai/documentProcessingService';
import { throwServiceError } from '@/utils/errorHandler';
import { assertServiceReady } from '@/utils/validation';

const BUCKET_NAME = 'academic-docs';

function getLocalDocsKey(userId) {
  return `exam-tracker-local-docs-${userId || 'guest'}`;
}

function readLocalDocuments(userId) {
  if (typeof window === 'undefined' || !window.localStorage || !userId) return [];
  try {
    const raw = JSON.parse(window.localStorage.getItem(getLocalDocsKey(userId)) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function writeLocalDocuments(userId, docs) {
  if (typeof window === 'undefined' || !window.localStorage || !userId) return;
  try {
    window.localStorage.setItem(getLocalDocsKey(userId), JSON.stringify(docs.slice(0, 50)));
  } catch {
    // Ignore storage quota errors
  }
}

export const DOCUMENT_KIND_OPTIONS = [
  { value: 'syllabus', label: 'Syllabus' },
  { value: 'semester_syllabus', label: 'Semester Syllabus' },
  { value: 'unit_syllabus', label: 'Unit Outline' },
  { value: 'exam_paper', label: 'Question Paper' },
  { value: 'assignment', label: 'Assignment' },
  { value: 'notes', label: 'Study Notes' },
];

function isMissingAcademicDocumentsError(error) {
  if (!error) return false;
  const code = String(error.code || '');
  const msg = String(error.message || '').toLowerCase();
  return (
    code === 'PGRST205' ||
    code === '42P01' ||
    msg.includes('academic_documents') && msg.includes('does not exist')
  );
}

/**
 * Loads all user-owned uploaded documents alongside subject metadata for filtering.
 */
export async function fetchDocumentLibrary(userId) {
  assertServiceReady(supabase, userId);

  const [docsRes, subjectsRes] = await Promise.all([
    supabase
      .from('academic_documents')
      .select(
        'id, subject_id, file_name, file_type, file_size_bytes, content_hash, storage_path, document_kind, status, extraction_method, extraction_confidence, extracted_text_preview, structured_payload, error_message, created_at, updated_at'
      )
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(200),
    supabase
      .from('subjects')
      .select('id, name, subject_code, color, semester')
      .eq('user_id', userId)
      .order('name', { ascending: true }),
  ]);

  if (subjectsRes.error) {
    throwServiceError(subjectsRes.error, 'Could not load subjects.');
  }

  const subjects = subjectsRes.data || [];
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));

  if (docsRes.error) {
    if (isMissingAcademicDocumentsError(docsRes.error)) {
      let supabaseHost = '';
      try {
        supabaseHost = new URL(import.meta.env.VITE_SUPABASE_URL || '').host;
      } catch {
        supabaseHost = '';
      }
      const localDocs = readLocalDocuments(userId).map((doc) => ({
        ...doc,
        subject: doc.subject_id ? subjectMap.get(doc.subject_id) || null : null,
      }));
      return {
        schemaReady: false,
        schemaDiagnostic: `${docsRes.error.code || 'SCHEMA_MISSING'}${
          supabaseHost ? ` on ${supabaseHost}` : ''
        }`,
        documents: localDocs,
        subjects,
      };
    }
    throwServiceError(docsRes.error, 'Could not load document library.');
  }

  const documents = (docsRes.data || []).map((doc) => ({
    ...doc,
    subject: doc.subject_id ? subjectMap.get(doc.subject_id) || null : null,
  }));

  return {
    schemaReady: true,
    documents,
    subjects,
  };
}

/**
 * Uploads or stores a document in the central library cleanly with text extraction.
 */
export async function uploadDocumentToLibrary({
  userId,
  file = null,
  pastedText = '',
  title = '',
  documentKind = 'notes',
  subjectId = null,
}) {
  assertServiceReady(supabase, userId);

  const processed = await processAndStoreAcademicInput({
    userId,
    file,
    pastedText,
    documentKind,
  });

  if (processed.documentRecordId) {
    if (title?.trim() && !file) {
      await supabase
        .from('academic_documents')
        .update({ file_name: title.trim().slice(0, 120) })
        .eq('id', processed.documentRecordId)
        .eq('user_id', userId);
    }

    await updateAcademicDocumentResult(processed.documentRecordId, userId, {
      status: 'ready',
      subjectId: subjectId || null,
    });
  } else {
    // Store in local browser Document Library when Supabase migration 008 is pending
    const existing = readLocalDocuments(userId);
    const localRecord = {
      id: `local-${Date.now()}`,
      user_id: userId,
      subject_id: subjectId || null,
      file_name: file?.name || title?.trim() || 'Pasted Document',
      file_type: file?.type || 'text/plain',
      file_size_bytes: Number(file?.size || processed.text?.length || 0),
      content_hash: processed.contentHash || '',
      storage_path: null,
      document_kind: documentKind,
      status: 'ready',
      extraction_method: processed.extractionMethod || 'local_text',
      extraction_confidence: null,
      extracted_text_preview: (processed.text || '').slice(0, 4000),
      structured_payload: null,
      created_at: new Date().toISOString(),
      isLocalFallback: true,
    };
    writeLocalDocuments(userId, [localRecord, ...existing]);
  }

  return processed;
}

/**
 * Updates subject link or category on an academic document record.
 */
export async function updateDocumentLibraryMetadata(
  documentId,
  userId,
  { subject_id = null, document_kind = null }
) {
  assertServiceReady(supabase, userId);

  if (String(documentId).startsWith('local-')) {
    const local = readLocalDocuments(userId);
    let updatedItem = null;
    const next = local.map((doc) => {
      if (doc.id !== documentId) return doc;
      updatedItem = {
        ...doc,
        subject_id: subject_id !== undefined ? subject_id || null : doc.subject_id,
        document_kind: document_kind || doc.document_kind,
      };
      return updatedItem;
    });
    writeLocalDocuments(userId, next);
    return updatedItem || { id: documentId, subject_id, document_kind };
  }

  const updates = {};
  if (subject_id !== undefined) updates.subject_id = subject_id || null;
  if (document_kind) updates.document_kind = document_kind;

  const { data, error } = await supabase
    .from('academic_documents')
    .update(updates)
    .eq('id', documentId)
    .eq('user_id', userId)
    .select('id, subject_id, document_kind')
    .single();

  if (error) throwServiceError(error, 'Could not update document details.');
  return data;
}

/**
 * Generates a short-lived signed download URL for files stored in Supabase Storage.
 */
export async function getDocumentDownloadUrl(storagePath) {
  if (!supabase || !storagePath) return null;
  const { data, error } = await supabase.storage
    .from(BUCKET_NAME)
    .createSignedUrl(storagePath, 120);
  if (error || !data?.signedUrl) {
    throw new Error('Could not generate secure download link for this file.');
  }
  return data.signedUrl;
}

/**
 * Deletes an academic document record and removes its private storage object when present.
 */
export async function deleteAcademicDocument(doc, userId) {
  assertServiceReady(supabase, userId);
  if (!doc?.id) throw new Error('Invalid document reference.');

  if (String(doc.id).startsWith('local-')) {
    const next = readLocalDocuments(userId).filter((d) => d.id !== doc.id);
    writeLocalDocuments(userId, next);
    return;
  }

  if (doc.storage_path) {
    await supabase.storage.from(BUCKET_NAME).remove([doc.storage_path]).catch(() => {});
  }

  const { error } = await supabase
    .from('academic_documents')
    .delete()
    .eq('id', doc.id)
    .eq('user_id', userId);

  if (error) throwServiceError(error, 'Failed to delete document.');
}
