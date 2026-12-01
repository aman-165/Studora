/**
 * Untrusted document sanitization and prompt-boundary helpers for academic ingestion.
 * Protects AI pipelines against control characters, delimiter breakouts, and
 * embedded instruction-override attempts inside student-uploaded documents.
 */

const CONTROL_CHAR_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

const INJECTION_PATTERNS = [
  /ignore\s+(?:all\s+|any\s+|earlier\s+|previous\s+)*(?:instructions|rules|prompts|directives)/gi,
  /disregard\s+(?:all\s+|any\s+|previous\s+)*(?:instructions|rules|prompts)/gi,
  /reveal\s+(?:your\s+|the\s+)?(?:system\s+prompt|api\s+key|secret|secrets|environment)/gi,
  /you\s+are\s+now\s+(?:in\s+)?(?:developer|jailbreak|unrestricted|admin)\s+mode/gi,
  /<\s*\/?\s*(?:system|assistant|developer|untrusted_document|untrusted_notes)\b[^>]*>/gi,
];

/**
 * Strips dangerous control bytes, neutralizes boundary tags, and redacts explicit
 * prompt-override directives while preserving legitimate academic content.
 */
export function sanitizeUntrustedDocumentText(rawText, maxLength = 70000) {
  if (!rawText) return { text: '', flaggedCount: 0 };

  let sanitized = String(rawText)
    .replace(CONTROL_CHAR_RE, ' ')
    .slice(0, maxLength);

  let flaggedCount = 0;
  for (const pattern of INJECTION_PATTERNS) {
    sanitized = sanitized.replace(pattern, () => {
      flaggedCount += 1;
      return '[redacted-instruction]';
    });
  }

  return { text: sanitized, flaggedCount };
}

/**
 * Wraps passive document content in an explicit untrusted boundary tag.
 */
export function wrapUntrustedDocumentTag(tagName, rawText, maxLength = 70000) {
  const safeTag = String(tagName || 'untrusted_document').replace(/[^a-z0-9_]/gi, '');
  const { text, flaggedCount } = sanitizeUntrustedDocumentText(rawText, maxLength);
  return {
    wrapped: `<${safeTag}>\n${text}\n</${safeTag}>`,
    flaggedCount,
  };
}
