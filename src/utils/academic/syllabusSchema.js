import { DIFFICULTY_LEVELS } from '@/lib/constants';

export const TOPIC_TYPES = ['Theory', 'Numerical', 'Programming', 'Practical'];
export const IMPORTANCE_LEVELS = ['Core', 'High Yield', 'Supporting'];
export const PROVENANCE_TYPES = ['extracted', 'inferred', 'generated', 'manual'];

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function cleanString(value, maxLen = 300) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function normalizeStringList(items = [], { maxItems = 25, maxLen = 220 } = {}) {
  if (!Array.isArray(items)) return [];
  const seen = new Set();
  const out = [];
  for (const item of items) {
    const cleaned = cleanString(item, maxLen);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= maxItems) break;
  }
  return out;
}

function normalizeEnum(value, allowed, fallback) {
  if (!value) return fallback;
  const lowered = String(value).trim().toLowerCase();
  const found = allowed.find((item) => item.toLowerCase() === lowered);
  return found || fallback;
}

function normalizeMinutes(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) {
    return { minutes: 35, minutesInferred: true };
  }
  return {
    minutes: Math.max(5, Math.min(360, Math.round(num))),
    minutesInferred: false,
  };
}

function normalizeCredits(value) {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0 || num > 30) return null;
  return Number(num.toFixed(1));
}

function makeTempId(prefix, index) {
  return `${prefix}-${index}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Validates, deduplicates, tags provenance, and scores confidence of raw
 * structured syllabus JSON returned by Edge AI or local parser.
 */
export function validateAndNormalizeSyllabusPayload(
  raw = {},
  { existingSubjects = [] } = {}
) {
  const warnings = [];
  const rawWarnings = Array.isArray(raw?.warnings) ? raw.warnings : [];
  for (const w of rawWarnings) {
    const cleaned = cleanString(w, 240);
    if (cleaned) warnings.push(cleaned);
  }

  const rawSubject = raw?.subject || {};
  const subjectName = cleanString(rawSubject.name, 140);
  const subjectCode = cleanString(rawSubject.code, 40);
  const semester = cleanString(rawSubject.semester, 80);
  const credits = normalizeCredits(rawSubject.credits);
  const examDateRaw = cleanString(rawSubject.exam_date, 20);
  const examDate = ISO_DATE_RE.test(examDateRaw) ? examDateRaw : null;

  if (!subjectName) {
    warnings.push('Subject name could not be detected cleanly; please enter or confirm it before saving.');
  }

  // Duplicate subject detection
  const matchedExistingSubject = existingSubjects.find((s) => {
    const existingName = cleanString(s?.name, 140).toLowerCase();
    const existingCode = cleanString(s?.subject_code, 40).toLowerCase();
    if (subjectCode && existingCode && subjectCode.toLowerCase() === existingCode) {
      return true;
    }
    return Boolean(subjectName && existingName && subjectName.toLowerCase() === existingName);
  });

  if (matchedExistingSubject) {
    warnings.push(
      `A subject matching "${matchedExistingSubject.name}" already exists in your workspace.`
    );
  }

  // Deduplicate units & topics
  const rawUnits = Array.isArray(raw?.units) ? raw.units : [];
  const unitBuckets = new Map();
  let nextUnitNum = 1;
  let duplicateUnitsMerged = 0;
  let duplicateTopicsRemoved = 0;

  for (const u of rawUnits) {
    const rawNum = Number(u?.unit_number);
    const unitNumber =
      Number.isFinite(rawNum) && rawNum >= 1 ? Math.round(rawNum) : nextUnitNum;
    nextUnitNum = Math.max(nextUnitNum + 1, unitNumber + 1);

    const unitTitle = cleanString(u?.title, 160) || `Unit ${unitNumber}`;
    const unitKey = `${unitNumber}::${unitTitle.toLowerCase()}`;

    let bucket = unitBuckets.get(unitKey);
    if (!bucket) {
      bucket = {
        tempId: makeTempId('unit', unitBuckets.size + 1),
        unit_number: unitNumber,
        title: unitTitle,
        topics: [],
        seenTopicTitles: new Set(),
      };
      unitBuckets.set(unitKey, bucket);
    } else {
      duplicateUnitsMerged += 1;
    }

    const rawTopics = Array.isArray(u?.topics) ? u.topics : [];
    for (const t of rawTopics) {
      const title = cleanString(typeof t === 'string' ? t : t?.title, 180);
      if (!title) continue;
      const topicKey = title.toLowerCase();
      if (bucket.seenTopicTitles.has(topicKey)) {
        duplicateTopicsRemoved += 1;
        continue;
      }
      bucket.seenTopicTitles.add(topicKey);

      const difficulty = normalizeEnum(t?.difficulty, DIFFICULTY_LEVELS, 'Medium');
      const topicType = normalizeEnum(t?.topic_type, TOPIC_TYPES, 'Theory');
      const importance = normalizeEnum(t?.importance, IMPORTANCE_LEVELS, 'Core');
      const { minutes, minutesInferred } = normalizeMinutes(t?.estimated_minutes);
      const provenance = normalizeEnum(
        t?.provenance,
        PROVENANCE_TYPES,
        'extracted'
      );

      bucket.topics.push({
        tempId: makeTempId('topic', bucket.topics.length + 1),
        title,
        description: cleanString(t?.description, 600),
        subtopics: normalizeStringList(t?.subtopics, { maxItems: 15, maxLen: 180 }),
        learning_objectives: normalizeStringList(t?.learning_objectives, {
          maxItems: 10,
          maxLen: 220,
        }),
        topic_type: topicType,
        difficulty,
        estimated_minutes: minutes,
        minutesInferred,
        importance,
        prerequisites: normalizeStringList(t?.prerequisites, {
          maxItems: 8,
          maxLen: 140,
        }),
        provenance,
        source_excerpt: cleanString(t?.source_excerpt, 200),
      });
    }
  }

  const units = Array.from(unitBuckets.values())
    .sort((a, b) => a.unit_number - b.unit_number)
    .map(({ seenTopicTitles: _drop, ...rest }) => rest);

  const totalTopics = units.reduce((sum, u) => sum + u.topics.length, 0);
  const totalSubtopics = units.reduce(
    (sum, u) =>
      sum + u.topics.reduce((tSum, top) => tSum + top.subtopics.length, 0),
    0
  );

  if (duplicateUnitsMerged > 0 || duplicateTopicsRemoved > 0) {
    warnings.push(
      `Deduplication merged ${duplicateUnitsMerged} duplicate unit(s) and skipped ${duplicateTopicsRemoved} duplicate topic(s).`
    );
  }

  if (units.length === 0 || totalTopics === 0) {
    warnings.push(
      'Few or no structured units/topics were detected. Review or add units manually before approving.'
    );
  }

  // Evaluate honest confidence (blend model-reported confidence + structural completeness)
  const rawConf = Number(raw?.confidence);
  let structuralScore = 0.25;
  if (subjectName) structuralScore += 0.2;
  if (units.length >= 2) structuralScore += 0.25;
  else if (units.length === 1) structuralScore += 0.15;
  if (totalTopics >= 6) structuralScore += 0.2;
  else if (totalTopics >= 2) structuralScore += 0.1;
  if (subjectCode || semester) structuralScore += 0.1;

  const confidence = Number(
    (
      Number.isFinite(rawConf) && rawConf > 0 && rawConf <= 1
        ? rawConf * 0.6 + structuralScore * 0.4
        : structuralScore
    ).toFixed(2)
  );

  const confidenceLabel =
    confidence >= 0.78 ? 'High' : confidence >= 0.5 ? 'Moderate' : 'Low';

  return {
    subject: {
      name: subjectName,
      code: subjectCode,
      semester,
      credits,
      exam_date: examDate,
      provenance: subjectName ? normalizeEnum(rawSubject.provenance, PROVENANCE_TYPES, 'extracted') : 'manual',
    },
    course_outcomes: normalizeStringList(raw?.course_outcomes, { maxItems: 20, maxLen: 260 }),
    practical_work: normalizeStringList(raw?.practical_work, { maxItems: 25, maxLen: 240 }),
    reference_materials: normalizeStringList(raw?.reference_materials, {
      maxItems: 20,
      maxLen: 240,
    }),
    exam_info: {
      marks_distribution: cleanString(raw?.exam_info?.marks_distribution, 300) || null,
      notes: cleanString(raw?.exam_info?.notes, 600),
    },
    units,
    stats: {
      totalUnits: units.length,
      totalTopics,
      totalSubtopics,
      duplicateUnitsMerged,
      duplicateTopicsRemoved,
    },
    duplicateMatch: matchedExistingSubject
      ? {
          id: matchedExistingSubject.id,
          name: matchedExistingSubject.name,
          subject_code: matchedExistingSubject.subject_code || '',
        }
      : null,
    confidence,
    confidenceLabel,
    warnings,
  };
}
