import { supabase } from '@/lib/supabase';
import {
  findCachedAnalysisByHash,
  updateAcademicDocumentResult,
} from '@/services/ai/documentProcessingService';
import { extractSyllabusDeterministically } from '@/utils/academic/localSyllabusExtractor';
import { sanitizeUntrustedDocumentText } from '@/utils/academic/promptSecurity';
import { validateAndNormalizeSyllabusPayload } from '@/utils/academic/syllabusSchema';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function invokeEdgeAcademicAi({ text, imageBase64, mimeType, signal }) {
  if (!supabase) {
    return { ok: false, reason: 'no_supabase' };
  }

  const maxAttempts = 2;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    if (signal?.aborted) throw new Error('Analysis cancelled.');

    try {
      const { data, error } = await supabase.functions.invoke('academic-ai', {
        body: {
          action: 'analyze_syllabus',
          text: String(text || '').slice(0, 70000),
          imageBase64: imageBase64 || undefined,
          mimeType: mimeType || undefined,
        },
      });

      if (error) {
        const msg = String(error.message || '');
        const errName = String(error.name || '');
        const status = Number(error.context?.status || 0);
        if (
          status === 0 ||
          status === 404 ||
          status === 501 ||
          errName === 'FunctionsFetchError' ||
          errName === 'FunctionsRelayError' ||
          msg.includes('Failed to send a request to the Edge Function') ||
          msg.includes('AI_PROVIDER_NOT_CONFIGURED')
        ) {
          return { ok: false, reason: 'edge_not_configured' };
        }
        if (attempt < maxAttempts && status >= 500) {
          await sleep(500 * attempt);
          continue;
        }
        return { ok: false, reason: 'edge_error', message: msg };
      }

      if (data?.data) {
        return {
          ok: true,
          provider: data.provider || 'edge-ai',
          model: data.model || '',
          payload: data.data,
        };
      }
      return { ok: false, reason: 'empty_edge_response' };
    } catch (err) {
      if (signal?.aborted) throw new Error('Analysis cancelled.');
      if (attempt < maxAttempts) {
        await sleep(450 * attempt);
        continue;
      }
      return { ok: false, reason: 'network_error', message: err?.message || '' };
    }
  }

  return { ok: false, reason: 'edge_unavailable' };
}

/**
 * Analyzes extracted syllabus content via:
 *   1. Content-hash cache (avoids duplicate AI calls)
 *   2. Supabase Edge Function `academic-ai` (Gemini/OpenAI + multimodal OCR)
 *   3. Deterministic local fallback parser (when Edge AI is not yet deployed)
 */
export async function analyzeSyllabusContent({
  userId,
  documentRecordId = null,
  contentHash = '',
  text = '',
  ocrImageBase64 = '',
  ocrMimeType = '',
  extractionWarnings = [],
  existingSubjects = [],
  useCache = true,
  onProgress,
  signal,
}) {
  if (signal?.aborted) throw new Error('Analysis cancelled.');

  const { text: sanitizedText, flaggedCount } = sanitizeUntrustedDocumentText(text, 70000);

  if (!String(sanitizedText || '').trim() && !ocrImageBase64) {
    throw new Error('No readable text or scanned page image was extracted from this input.');
  }

  // 1. Reuse cached structured result if identical hash already processed
  if (useCache && userId && contentHash) {
    onProgress?.('analyzing', 'Checking cached syllabus analysis...');
    const cached = await findCachedAnalysisByHash(userId, contentHash, 'syllabus');
    if (cached?.structured_payload) {
      const normalized = validateAndNormalizeSyllabusPayload(cached.structured_payload, {
        existingSubjects,
      });
      return {
        ...normalized,
        analysisMode: 'cached',
        provider: 'cache',
        documentRecordId: documentRecordId || cached.id,
      };
    }
  }

  onProgress?.('analyzing', 'Analyzing units, topics, learning objectives, and metadata...');

  // 2. Try secure server-side Edge Function first
  const edgeResult = await invokeEdgeAcademicAi({
    text: sanitizedText,
    imageBase64: ocrImageBase64,
    mimeType: ocrMimeType,
    signal,
  });

  if (signal?.aborted) throw new Error('Analysis cancelled.');

  let rawStructured;
  let analysisMode = 'ai';
  let provider = edgeResult.provider || 'edge-ai';
  const extraWarnings = [...extractionWarnings];
  if (flaggedCount > 0) {
    extraWarnings.push(
      `Sanitized ${flaggedCount} suspicious directive phrase(s) from the uploaded document before analysis.`
    );
  }

  if (edgeResult.ok) {
    rawStructured = edgeResult.payload;
  } else {
    if (!String(sanitizedText || '').trim() && ocrImageBase64) {
      throw new Error(
        'This scanned document or image requires OCR on the academic-ai Edge Function (configure GEMINI_API_KEY or OPENAI_API_KEY in Supabase Edge Secrets).'
      );
    }

    analysisMode = 'local_fallback';
    provider = 'local_parser';
    rawStructured = extractSyllabusDeterministically(sanitizedText);

    if (edgeResult.reason === 'edge_error' && edgeResult.message) {
      extraWarnings.push(
        `Remote AI fallback triggered (${edgeResult.message}). Showing local structured parse.`
      );
    }
  }

  onProgress?.('validating', 'Validating schema, detecting duplicates, and scoring confidence...');

  const normalized = validateAndNormalizeSyllabusPayload(rawStructured, {
    existingSubjects,
  });

  normalized.warnings = Array.from(new Set([...extraWarnings, ...normalized.warnings]));

  if (documentRecordId && userId) {
    await updateAcademicDocumentResult(documentRecordId, userId, {
      status: 'ready',
      structuredPayload: normalized,
      confidence: normalized.confidence,
    });
  }

  return {
    ...normalized,
    analysisMode,
    provider,
    documentRecordId,
  };
}
