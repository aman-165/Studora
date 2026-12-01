import { supabase } from '@/lib/supabase';
import { extractAcademicDocument } from '@/services/ai/documentExtractionService';

const BUCKET_NAME = 'academic-docs';

export async function computeTextSha256(content = '') {
  const input = String(content || '');
  if (!input) return '';

  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(input);
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  // Lightweight deterministic fallback hash for non-WebCrypto test environments
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fnv-${(hash >>> 0).toString(16)}`;
}

/**
 * Checks whether an identical syllabus content hash was already analyzed for this user
 * so duplicate AI calls are avoided.
 */
export async function findCachedAnalysisByHash(userId, contentHash, documentKind = 'syllabus') {
  if (!supabase || !userId || !contentHash) return null;

  try {
    const { data, error } = await supabase
      .from('academic_documents')
      .select('id, structured_payload, extraction_method, extraction_confidence')
      .eq('user_id', userId)
      .eq('content_hash', contentHash)
      .eq('document_kind', documentKind)
      .in('status', ['ready', 'applied'])
      .not('structured_payload', 'is', null)
      .order('created_at', { ascending: false })
      .limit(1);

    if (error || !data?.length) return null;
    return data[0];
  } catch {
    return null;
  }
}

/**
 * Uploads raw file into private user-scoped storage (best-effort, non-blocking)
 * and inserts an academic_documents record if migration 008 is deployed.
 */
export async function processAndStoreAcademicInput({
  userId,
  file = null,
  pastedText = '',
  documentKind = 'syllabus',
  onProgress,
  signal,
}) {
  onProgress?.('extracting', 'Reading document and extracting academic text...');

  let extracted = {
    text: String(pastedText || '').trim(),
    extractionMethod: 'pasted_text',
    needsOcr: false,
    ocrImageBase64: '',
    ocrMimeType: '',
    warnings: [],
  };

  if (file) {
    extracted = await extractAcademicDocument(file, { signal });
  }

  if (signal?.aborted) {
    throw new Error('Processing cancelled.');
  }

  const hashBasis = extracted.text || extracted.ocrImageBase64.slice(0, 8192);
  const contentHash = await computeTextSha256(hashBasis);

  let storagePath = null;
  if (supabase && userId && file) {
    try {
      const safeName = (file.name || 'document')
        .replace(/[^a-zA-Z0-9._-]/g, '_')
        .slice(0, 80);
      const targetPath = `${userId}/${Date.now()}-${safeName}`;
      const { error: uploadErr } = await supabase.storage
        .from(BUCKET_NAME)
        .upload(targetPath, file, { upsert: false });
      if (!uploadErr) {
        storagePath = targetPath;
      }
    } catch {
      // Storage bucket is optional in early deployments; never block syllabus parsing.
    }
  }

  let documentRecordId = null;
  if (supabase && userId) {
    try {
      const { data, error } = await supabase
        .from('academic_documents')
        .insert({
          user_id: userId,
          file_name: file?.name || 'Pasted Syllabus Text',
          file_type: file?.type || 'text/plain',
          file_size_bytes: Number(file?.size || extracted.text.length || 0),
          content_hash: contentHash,
          storage_path: storagePath,
          document_kind: documentKind,
          status: 'analyzing',
          extraction_method: extracted.extractionMethod,
          extracted_text_preview: extracted.text.slice(0, 1500),
        })
        .select('id')
        .single();

      if (!error && data?.id) {
        documentRecordId = data.id;
      }
    } catch {
      // Non-fatal if migration 008 is pending.
    }
  }

  return {
    documentRecordId,
    storagePath,
    contentHash,
    ...extracted,
  };
}

export async function updateAcademicDocumentResult(
  documentId,
  userId,
  { status, structuredPayload = null, confidence = null, errorMessage = '', subjectId = null } = {}
) {
  if (!supabase || !documentId || !userId) return;
  try {
    const updates = { status };
    if (structuredPayload !== null) updates.structured_payload = structuredPayload;
    if (confidence !== null) updates.extraction_confidence = confidence;
    if (errorMessage) updates.error_message = errorMessage.slice(0, 500);
    if (subjectId) updates.subject_id = subjectId;

    await supabase
      .from('academic_documents')
      .update(updates)
      .eq('id', documentId)
      .eq('user_id', userId);
  } catch {
    // Non-fatal tracking update.
  }
}
