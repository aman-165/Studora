function detectQuestionType(text = '') {
  const lower = text.toLowerCase();
  if (/\b[a-d]\)\s+/i.test(text) || /\bmcq\b|\bchoose the correct\b/.test(lower)) {
    return 'MCQ';
  }
  if (/\b(experiment|apparatus|procedure|lab|program|implement|write a code)\b/.test(lower)) {
    return 'Practical';
  }
  if (
    /\b(calculate|compute|find the|solve|derive|evaluate|determine|numerical)\b/.test(
      lower
    )
  ) {
    return 'Numerical';
  }
  if (
    text.length > 160 ||
    /\b(explain in detail|discuss|elaborate|compare and contrast|essay)\b/.test(lower)
  ) {
    return 'Long Answer';
  }
  return 'Short Answer';
}

function detectMarks(line = '') {
  const match = line.match(/(?:\(|\[)(\d{1,2})\s*(?:marks?|m)\s*(?:\)|\])|\b(\d{1,2})\s*marks?\b/i);
  if (!match) return 5;
  const val = Number(match[1] || match[2]);
  return Number.isFinite(val) && val >= 1 && val <= 100 ? val : 5;
}

function findBestTopicMatch(questionText = '', units = []) {
  const lowerQ = questionText.toLowerCase();
  let best = null;
  let bestHits = 0;

  for (const unit of units) {
    for (const topic of unit.topics || []) {
      const words = String(topic.title || '')
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length >= 4);
      const hits = words.reduce((cnt, w) => (lowerQ.includes(w) ? cnt + 1 : cnt), 0);
      if (hits > bestHits) {
        bestHits = hits;
        best = {
          topicId: topic.id || null,
          topicTitle: topic.title,
          unitId: unit.id || null,
          unitNumber: unit.unit_number,
        };
      }
    }
  }
  return best;
}

/**
 * Deterministically parses past exam paper questions without inventing questions.
 */
export function extractQuestionsDeterministically(
  rawText = '',
  { subjectId = null, units = [], sourceLabel = 'Uploaded exam paper' } = {}
) {
  const text = String(rawText || '')
    .trim()
    .replace(/\s+(?=Q\.?\s*\d+\s*[:.)])/gi, '\n');
  if (!text) return [];

  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const items = [];
  let current = '';

  const flushCurrent = () => {
    const cleaned = current
      .replace(/^(?:Q\.?\s*\d+\s*[:.)]?|\d+[.)]|\([a-z0-9]+\))\s*/i, '')
      .trim();
    if (cleaned.length >= 8) {
      const marks = detectMarks(cleaned);
      const qType = detectQuestionType(cleaned);
      const match = findBestTopicMatch(cleaned, units);
      items.push({
        tempId: `ext-q-${items.length + 1}`,
        subject_id: subjectId,
        unit_id: match?.unitId || null,
        topic_id: match?.topicId || null,
        matchedTopicTitle: match?.topicTitle || '',
        question_text: cleaned,
        answer_text: '',
        question_type: marks >= 10 && qType === 'Short Answer' ? 'Long Answer' : qType,
        difficulty: marks >= 10 ? 'Hard' : marks <= 2 ? 'Easy' : 'Medium',
        marks,
        tags: 'extracted-paper',
        source_type: 'extracted',
        source_reference: sourceLabel,
        selected: true,
      });
    }
    current = '';
  };

  for (const line of lines) {
    // Skip pure header lines
    if (/^(?:max(?:imum)?\s*marks|time\s*:|instructions|section\s+[a-z])\b/i.test(line)) {
      continue;
    }

    const startsNewQ = /^(?:Q\.?\s*\d+\s*[:.)]?|\d+[.)]\s+)/i.test(line);
    if (startsNewQ && current) {
      flushCurrent();
    }
    current = current ? `${current} ${line}` : line;
  }
  if (current) flushCurrent();

  // If no numbered questions were found, extract question-mark sentences directly
  if (items.length <= 1 && text.includes('?')) {
    const qSentences = text
      .split(/(?<=\?)\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 10 && s.endsWith('?'));
    if (qSentences.length > items.length) {
      return qSentences.map((qText, idx) => {
        const marks = detectMarks(qText);
        const qType = detectQuestionType(qText);
        const match = findBestTopicMatch(qText, units);
        return {
          tempId: `ext-q-${idx + 1}`,
          subject_id: subjectId,
          unit_id: match?.unitId || null,
          topic_id: match?.topicId || null,
          matchedTopicTitle: match?.topicTitle || '',
          question_text: qText,
          answer_text: '',
          question_type: qType,
          difficulty: marks >= 10 ? 'Hard' : 'Medium',
          marks,
          tags: 'extracted-paper',
          source_type: 'extracted',
          source_reference: sourceLabel,
          selected: true,
        };
      });
    }
  }

  return items;
}

/**
 * Generates study practice questions tagged strictly as `ai_generated`.
 */
export function buildLocalPracticeQuestions({
  topic,
  subjectId,
  subjectName = '',
  count = 4,
} = {}) {
  if (!topic?.title) return [];

  const topicType = topic.topic_type || 'Theory';
  const disclaimer = `Practice prompt (${subjectName || 'Study'} · not an official exam question)`;
  const prompts = [
    {
      question_text: `Define and explain the core principles of "${topic.title}".`,
      answer_text:
        topic.description ||
        (topic.learning_objectives?.[0]
          ? `Key objective: ${topic.learning_objectives[0]}`
          : 'Summarize definitions, core intuition, and primary use cases.'),
      question_type: 'Short Answer',
      difficulty: 'Easy',
      marks: 4,
    },
    {
      question_text:
        topicType === 'Numerical'
          ? `State the primary equations for "${topic.title}" and outline the step-by-step solving method.`
          : topicType === 'Programming'
            ? `Write pseudocode or trace an implementation for "${topic.title}" including edge cases and time complexity.`
            : topicType === 'Practical'
              ? `Describe the experimental procedure, setup, and expected observation for "${topic.title}".`
              : `Compare strengths, limitations, and real-world applications of "${topic.title}".`,
      answer_text: 'Focus on steps, constraints, and boundary behavior.',
      question_type:
        topicType === 'Numerical'
          ? 'Numerical'
          : topicType === 'Practical'
            ? 'Practical'
            : 'Long Answer',
      difficulty: topic.difficulty || 'Medium',
      marks: 8,
    },
    {
      question_text: `Which common mistake or misconception occurs when applying "${topic.title}", and how do you avoid it?`,
      answer_text: 'Verify assumptions and test edge conditions carefully.',
      question_type: 'Short Answer',
      difficulty: 'Medium',
      marks: 5,
    },
  ];

  if (Array.isArray(topic.subtopics) && topic.subtopics.length > 0) {
    const subTitle =
      typeof topic.subtopics[0] === 'string'
        ? topic.subtopics[0]
        : topic.subtopics[0]?.title;
    if (subTitle) {
      prompts.push({
        question_text: `Explain how "${subTitle}" fits within "${topic.title}".`,
        answer_text: `Connect ${subTitle} back to the parent concept.`,
        question_type: 'Important Exam Question',
        difficulty: 'Medium',
        marks: 6,
      });
    }
  }

  return prompts.slice(0, count).map((p, idx) => ({
    tempId: `prac-q-${idx + 1}`,
    subject_id: subjectId,
    unit_id: topic.unit_id || null,
    topic_id: topic.id || null,
    ...p,
    tags: 'ai-practice',
    source_type: 'ai_generated',
    source_reference: disclaimer,
    selected: true,
  }));
}
