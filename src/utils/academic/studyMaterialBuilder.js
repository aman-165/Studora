export const MATERIAL_TYPE_OPTIONS = [
  { value: 'short_notes', label: 'Short Notes' },
  { value: 'detailed_notes', label: 'Detailed Notes' },
  { value: 'summary', label: 'Quick Summary' },
  { value: 'exam_answer', label: 'Model Exam Answer' },
  { value: 'flashcards', label: 'Flashcards' },
  { value: 'formulas', label: 'Formula Sheet' },
  { value: 'revision_notes', label: 'Revision Notes' },
];

export const MATERIAL_TYPE_LABELS = Object.fromEntries(
  MATERIAL_TYPE_OPTIONS.map((o) => [o.value, o.label])
);

function extractKeySentences(sourceText = '', limit = 8) {
  return String(sourceText || '')
    .split(/(?<=[.!?])\s+|\r?\n+/)
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter((s) => s.length >= 16)
    .slice(0, limit);
}

function extractFormulaLines(sourceText = '') {
  return String(sourceText || '')
    .split(/\r?\n+/)
    .map((l) => l.trim())
    .filter((l) => /[=→⇒≈≤≥]|\bO\([^)]+\)/.test(l) && l.length >= 4 && l.length <= 160)
    .slice(0, 10);
}

/**
 * Generates deterministic study materials when offline or Edge AI is unavailable.
 * Uses uploaded sourceText as primary grounding (`provenance: 'source_based'`)
 * whenever provided.
 */
export function buildLocalStudyMaterial({
  topic,
  subjectName = '',
  materialType = 'short_notes',
  sourceText = '',
} = {}) {
  const topicTitle = topic?.title || 'Study Topic';
  const label = MATERIAL_TYPE_LABELS[materialType] || 'Study Notes';
  const hasSource = Boolean(String(sourceText || '').trim());
  const provenance = hasSource ? 'source_based' : 'ai_generated';

  const subtopics = (topic?.subtopics || []).map((s) =>
    typeof s === 'string' ? s : s.title
  );
  const objectives = Array.isArray(topic?.learning_objectives)
    ? topic.learning_objectives
    : [];

  if (hasSource) {
    const bullets = extractKeySentences(sourceText, 10);
    const formulas = extractFormulaLines(sourceText);

    if (materialType === 'flashcards') {
      const cards = bullets.slice(0, 6).map((sentence, idx) => ({
        label: `Source Concept #${idx + 1} (${topicTitle})`,
        detail: sentence,
      }));
      return {
        title: `${topicTitle} — ${label}`,
        content: cards.map((c) => `Q: ${c.label}\nA: ${c.detail}`).join('\n\n'),
        structured_items: cards,
        provenance,
      };
    }

    if (materialType === 'formulas') {
      const items = formulas.map((f, idx) => ({
        label: `Formula ${idx + 1}`,
        detail: f,
      }));
      return {
        title: `${topicTitle} — ${label}`,
        content:
          items.length > 0
            ? items.map((i) => `- ${i.detail}`).join('\n')
            : `No explicit equations were matched in the uploaded notes. Key extracted lines:\n${bullets.slice(0, 5).map((b) => `- ${b}`).join('\n')}`,
        structured_items: items,
        provenance,
      };
    }

    return {
      title: `${topicTitle} — ${label}`,
      content: [
        `# ${topicTitle} (${label})`,
        subjectName ? `Subject: ${subjectName}` : '',
        '',
        '## Key Points from Your Uploaded Material',
        ...bullets.map((b) => `- ${b}`),
      ]
        .filter((line) => line !== '')
        .join('\n'),
      structured_items: bullets.slice(0, 6).map((b, i) => ({
        label: `Key Point ${i + 1}`,
        detail: b,
      })),
      provenance,
    };
  }

  // Synthesized fallback grounded in topic syllabus metadata (`provenance: 'ai_generated'`)
  if (materialType === 'flashcards') {
    const items = [
      {
        label: `Core definition of ${topicTitle}`,
        detail:
          topic?.description ||
          `Explain the core concept, purpose, and boundaries of ${topicTitle}.`,
      },
      ...subtopics.slice(0, 4).map((sub) => ({
        label: `Role of "${sub}" in ${topicTitle}`,
        detail: `Describe how ${sub} works and its trade-offs.`,
      })),
      ...objectives.slice(0, 2).map((obj, idx) => ({
        label: `Learning Objective #${idx + 1}`,
        detail: obj,
      })),
    ];

    return {
      title: `${topicTitle} — Flashcards`,
      content: items.map((c) => `Q: ${c.label}\nA: ${c.detail}`).join('\n\n'),
      structured_items: items,
      provenance,
    };
  }

  if (materialType === 'exam_answer') {
    const content = [
      `## Model Answer Structure: ${topicTitle}`,
      `1. **Introduction & Definition:** Clearly define ${topicTitle}${
        topic?.description ? ` (${topic.description})` : '.'
      }`,
      subtopics.length > 0
        ? `2. **Core Components / Subtopics:** ${subtopics.join(', ')}.`
        : '2. **Core Mechanism:** Break down key rules, workflow, or equations step by step.',
      objectives.length > 0
        ? `3. **Key Takeaways / Outcomes:**\n${objectives.map((o) => `   - ${o}`).join('\n')}`
        : '3. **Example & Trade-offs:** Include one concise example plus advantages/limitations.',
    ].join('\n\n');

    return {
      title: `${topicTitle} — Exam Answer Framework`,
      content,
      structured_items: [],
      provenance,
    };
  }

  const lines = [
    `# ${topicTitle} — ${label}`,
    topic?.description ? `**Overview:** ${topic.description}` : '',
    subtopics.length > 0
      ? `**Subtopics Covered:**\n${subtopics.map((s) => `- ${s}`).join('\n')}`
      : '',
    objectives.length > 0
      ? `**Learning Objectives:**\n${objectives.map((o) => `- ${o}`).join('\n')}`
      : '',
    topic?.notes ? `**Existing Notes:**\n${topic.notes}` : '',
    '',
    '_Tip: Upload lecture slides or personal PDF notes above for source-grounded extraction._',
  ].filter(Boolean);

  return {
    title: `${topicTitle} — ${label}`,
    content: lines.join('\n\n'),
    structured_items: subtopics.map((s) => ({ label: 'Subtopic', detail: s })),
    provenance,
  };
}
