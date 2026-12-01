const ROMAN_MAP = {
  i: 1,
  ii: 2,
  iii: 3,
  iv: 4,
  v: 5,
  vi: 6,
  vii: 7,
  viii: 8,
  ix: 9,
  x: 10,
  xi: 11,
  xii: 12,
};

function parseUnitIndex(token) {
  if (!token) return null;
  const trimmed = token.trim().toLowerCase();
  if (/^\d+$/.test(trimmed)) return Number(trimmed);
  return ROMAN_MAP[trimmed] || null;
}

function classifyTopicType(title = '') {
  const lower = title.toLowerCase();
  if (/\b(lab|experiment|practical|hardware|setup|apparatus|circuit)\b/.test(lower)) {
    return 'Practical';
  }
  if (
    /\b(code|program|implement|algorithm|python|java|c\+\+|sql|javascript|debug|api|data structure|recursion|tree|graph)\b/.test(
      lower
    )
  ) {
    return 'Programming';
  }
  if (
    /\b(numerical|equation|calculus|integral|derivative|theorem|proof|matrix|transform|probability|distribution|formula|solve)\b/.test(
      lower
    )
  ) {
    return 'Numerical';
  }
  return 'Theory';
}

function estimateTopicMinutes(title = '', subtopics = [], topicType = 'Theory') {
  const base = topicType === 'Numerical' || topicType === 'Programming' ? 45 : 30;
  const subBonus = Math.min(45, subtopics.length * 10);
  const lengthBonus = title.length > 55 ? 10 : 0;
  return Math.min(120, base + subBonus + lengthBonus);
}

/**
 * Deterministic syllabus structure extractor used when offline or when no remote
 * LLM provider is configured on the academic-ai Edge Function.
 * Never fabricates missing metadata (subject code, credits, semester, exam date).
 */
export function extractSyllabusDeterministically(rawText = '') {
  const text = String(rawText || '').trim();
  if (!text) {
    return {
      subject: { name: '', code: '', semester: '', credits: null, exam_date: null, provenance: 'manual' },
      course_outcomes: [],
      practical_work: [],
      reference_materials: [],
      exam_info: { marks_distribution: null, notes: '' },
      units: [],
      confidence: 0,
      warnings: ['No readable text was found in the uploaded syllabus.'],
    };
  }

  // Normalize inline unit markers or bullet symbols that arrive flattened onto one line
  const preprocessed = text
    .replace(/\s+(?=(?:UNIT|MODULE|CHAPTER)\s*(?:[-–:]\s*)?(?:[IVX]+|\d+)\b)/gi, '\n')
    .replace(/\s+(?=[•▪➢●]\s*)/g, '\n');

  const lines = preprocessed
    .split(/\r?\n/)
    .map((line) => line.replace(/\t/g, '  ').trimEnd())
    .filter((line) => {
      const t = line.trim();
      if (!t) return false;
      if (/^(?:page\s+\d+(?:\s*(?:of|\/)\s*\d+)?|\d{1,2})$/i.test(t)) return false;
      return true;
    });

  // Explicit metadata extraction (never fabricated)
  let subjectName = '';
  let subjectCode = '';
  let semester = '';
  let credits = null;
  let marksDistribution = null;

  const subjectLineMatch = text.match(
    /(?:course\s*title|subject\s*name|course\s*name|subject|course)\s*[:\-]\s*([^\n]{3,120})/i
  );
  if (subjectLineMatch) {
    subjectName = subjectLineMatch[1].trim();
  }

  const codeMatch =
    text.match(/(?:course\s*code|subject\s*code|code)\s*[:\-]\s*([A-Z]{2,6}[\s\-]?\d{2,4}[A-Z]?)/i) ||
    text.slice(0, 600).match(/\b([A-Z]{2,5}[\-]?\d{3,4}[A-Z]?)\b/);
  if (codeMatch) {
    subjectCode = codeMatch[1].replace(/\s+/g, '').toUpperCase();
  }

  const semMatch = text.match(/\b(semester\s*[:\-]?\s*(?:[IVX]+|\d+|[A-Za-z]+\s+\d{4}))\b/i);
  if (semMatch) {
    semester = semMatch[1].replace(/^semester\s*[:\-]?\s*/i, 'Semester ').trim();
  }

  const creditsMatch = text.match(/\bcredits?\s*[:\-]\s*(\d+(?:\.\d+)?)/i);
  if (creditsMatch) {
    credits = Number(creditsMatch[1]);
  }

  const marksMatch = text.match(
    /(?:marks\s*distribution|evaluation\s*scheme|assessment)\s*[:\-]?\s*([^\n]{5,200})/i
  );
  if (marksMatch) {
    marksDistribution = marksMatch[1].trim();
  }

  // Fallback subject name inference from descriptive top lines (skip university/page boilerplate)
  if (!subjectName && lines.length > 0) {
    const noiseRe =
      /^(?:unit|module|chapter|co\d+|syllabus|curriculum|objectives?|university|institute|college|school\s+of|faculty\s+of|department\s+of|semester\s*(?:\d+|[IVX]+)?|b\.?\s*tech|m\.?\s*tech|b\.?\s*sc|m\.?\s*sc|b\.?c\.?a|m\.?c\.?a)\b/i;

    for (const candidateLine of lines.slice(0, 6)) {
      const candidate = candidateLine.trim();
      if (candidate.length < 4 || candidate.length > 120) continue;
      if (noiseRe.test(candidate)) continue;

      const cleanedTitle = candidate
        .replace(subjectCode, '')
        .replace(/^[\-\:\|–\s]+|[\-\:\|–\s]+$/g, '')
        .trim();
      if (cleanedTitle.length >= 3) {
        subjectName = cleanedTitle;
        break;
      }
    }
  }

  const courseOutcomes = [];
  const practicalWork = [];
  const referenceMaterials = [];
  const units = [];

  let activeSection = 'general'; // 'units' | 'co' | 'practical' | 'refs' | 'general'
  let currentUnit = null;
  let lastTopic = null;
  let baseBulletIndent = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    const leadingSpaces = rawLine.match(/^\s*/)?.[0].length || 0;
    const hasBulletPrefix = /^\s*(?:[-*•o▪]+|\d+[.)])\s+/.test(rawLine);
    const isNestedSubBullet =
      Boolean(lastTopic) &&
      hasBulletPrefix &&
      baseBulletIndent !== null &&
      leadingSpaces >= baseBulletIndent + 2 &&
      !line.includes('|');

    // Detect non-unit syllabus blocks
    if (/^(?:course\s*outcomes?|learning\s*outcomes?)\s*:?$/i.test(line)) {
      activeSection = 'co';
      continue;
    }
    if (/^(?:practicals?|practical\s*work|lab\s*experiments?|list\s*of\s*experiments?)\s*:?$/i.test(line)) {
      activeSection = 'practical';
      continue;
    }
    if (/^(?:references?|reference\s*(?:books|materials)|text\s*books?)\s*:?$/i.test(line)) {
      activeSection = 'refs';
      continue;
    }

    // Inline CO lines e.g. "CO1: Analyze algorithms..."
    if (/^CO\s*\d+\s*[:\-.]/i.test(line)) {
      activeSection = 'co';
      courseOutcomes.push(line);
      continue;
    }

    // Unit / Module / Chapter heading (supports "UNIT - I", "UNIT I Title", "Unit 1: Title")
    const unitMatch = line.match(
      /^(?:#+\s*)?(?:unit|module|chapter)\s*(?:[-–:]\s*)?([IVX]+|\d+)\b\s*[:\-–.]?\s*(.*)$/i
    );
    if (unitMatch) {
      activeSection = 'units';
      const parsedNum = parseUnitIndex(unitMatch[1]) || units.length + 1;
      const unitTitle = (unitMatch[2] || `Unit ${parsedNum}`)
        .replace(/\(.*?\bhrs?\b.*?\)/i, '')
        .trim();
      currentUnit = {
        unit_number: parsedNum,
        title: unitTitle || `Unit ${parsedNum}`,
        topics: [],
      };
      units.push(currentUnit);
      lastTopic = null;
      baseBulletIndent = null;
      continue;
    }

    // Section population
    if (activeSection === 'co') {
      const cleanedCo = line.replace(/^(?:[-*•]+|\d+[.)])\s*/, '').trim();
      if (cleanedCo.length >= 4) courseOutcomes.push(cleanedCo);
      continue;
    }
    if (activeSection === 'practical') {
      const cleanedPrac = line.replace(/^(?:[-*•]+|\d+[.)])\s*/, '').trim();
      if (cleanedPrac.length >= 4) practicalWork.push(cleanedPrac);
      continue;
    }
    if (activeSection === 'refs') {
      const cleanedRef = line.replace(/^(?:[-*•]+|\d+[.)])\s*/, '').trim();
      if (cleanedRef.length >= 4) referenceMaterials.push(cleanedRef);
      continue;
    }

    // Nested subtopic bullet belongs to previous topic
    if (isNestedSubBullet) {
      const subClean = line.replace(/^(?:[-*•o▪]+|\d+[.)])\s*/, '').trim();
      if (subClean) lastTopic.subtopics.push(subClean);
      continue;
    }

    // Topic lines inside a unit
    if (currentUnit) {
      if (hasBulletPrefix && baseBulletIndent === null) {
        baseBulletIndent = leadingSpaces;
      }
      const cleaned = line.replace(/^(?:[-*•▪➢●]+|\d+[.)])\s*/, '').trim();
      if (!cleaned || cleaned.length < 3) continue;

      // Skip standalone syllabus metadata lines accidentally placed inside a unit block
      if (/^(?:hours|lectures?|credits?|text\s*books?|course\s*objectives?)\s*:/i.test(cleaned)) {
        continue;
      }

      // If no bullet prefix and line contains multiple comma-separated topics (common in university PDFs)
      if (
        !hasBulletPrefix &&
        !cleaned.includes('|') &&
        !cleaned.includes(';') &&
        cleaned.includes(',') &&
        cleaned.split(',').filter((p) => p.trim().length >= 3).length >= 2
      ) {
        const parts = cleaned
          .replace(/\.$/, '')
          .split(',')
          .map((p) => p.trim())
          .filter((p) => p.length >= 3);
        for (const piece of parts) {
          const type = classifyTopicType(piece);
          const mins = estimateTopicMinutes(piece, [], type);
          currentUnit.topics.push({
            title: piece,
            description: '',
            subtopics: [],
            learning_objectives: [],
            topic_type: type,
            difficulty: 'Medium',
            estimated_minutes: mins,
            importance: 'Core',
            prerequisites: [],
            provenance: 'extracted',
            source_excerpt: piece.slice(0, 120),
          });
        }
        lastTopic = currentUnit.topics[currentUnit.topics.length - 1] || null;
        continue;
      }

      // Support "Main Topic: subtopic 1, subtopic 2" or "Topic | Hard | 45"
      const pipeParts = cleaned.split('|').map((p) => p.trim());
      let topicTitle = pipeParts[0];
      const subtopics = [];

      if (topicTitle.includes(':')) {
        const colonIdx = topicTitle.indexOf(':');
        const head = topicTitle.slice(0, colonIdx).trim();
        const tail = topicTitle.slice(colonIdx + 1).trim();
        if (head.length >= 3 && tail.includes(',')) {
          topicTitle = head;
          for (const piece of tail.split(',')) {
            const trimmedPiece = piece.trim();
            if (trimmedPiece) subtopics.push(trimmedPiece);
          }
        }
      } else if (pipeParts.length === 1 && !topicTitle.includes('|') && topicTitle.includes(';')) {
        const semiParts = topicTitle
          .split(';')
          .map((s) => s.trim())
          .filter(Boolean);
        for (const piece of semiParts) {
          const type = classifyTopicType(piece);
          const mins = estimateTopicMinutes(piece, [], type);
          currentUnit.topics.push({
            title: piece,
            description: '',
            subtopics: [],
            learning_objectives: [],
            topic_type: type,
            difficulty: 'Medium',
            estimated_minutes: mins,
            importance: 'Core',
            prerequisites: [],
            provenance: 'extracted',
            source_excerpt: piece.slice(0, 120),
          });
        }
        lastTopic = currentUnit.topics[currentUnit.topics.length - 1] || null;
        continue;
      }

      const hasExplicitType =
        pipeParts.length >= 4 ||
        ['theory', 'numerical', 'programming', 'practical'].includes(
          (pipeParts[1] || '').toLowerCase()
        );
      const topicType = hasExplicitType
        ? pipeParts[1]
        : classifyTopicType(topicTitle);
      const difficultyVal = hasExplicitType
        ? pipeParts[2] || 'Medium'
        : pipeParts[1] || 'Medium';
      const explicitMinutes = Number(
        hasExplicitType ? pipeParts[3] : pipeParts[2]
      );
      const estMins =
        Number.isFinite(explicitMinutes) && explicitMinutes > 0
          ? explicitMinutes
          : estimateTopicMinutes(topicTitle, subtopics, topicType);

      const newTopic = {
        title: topicTitle,
        description: '',
        subtopics,
        learning_objectives: [],
        topic_type: topicType,
        difficulty: difficultyVal,
        estimated_minutes: estMins,
        importance: 'Core',
        prerequisites: [],
        provenance: 'extracted',
        source_excerpt: cleaned.slice(0, 140),
      };
      currentUnit.topics.push(newTopic);
      lastTopic = newTopic;
    }
  }

  // Fallback for unstructured bullet/numbered syllabi without explicit "Unit" headings
  if (units.length === 0) {
    const fallbackTopics = lines
      .filter((l) => /^\s*(?:[-*•▪➢●]+|\d+[.)])\s+/.test(l))
      .map((l) => l.replace(/^\s*(?:[-*•▪➢●]+|\d+[.)])\s+/, '').trim())
      .filter((l) => l.length >= 3 && !/^(?:co\d+|reference|text\s*book)/i.test(l));

    if (fallbackTopics.length > 0) {
      units.push({
        unit_number: 1,
        title: 'Syllabus Topics',
        topics: fallbackTopics.map((title) => {
          const type = classifyTopicType(title);
          return {
            title,
            description: '',
            subtopics: [],
            learning_objectives: [],
            topic_type: type,
            difficulty: 'Medium',
            estimated_minutes: estimateTopicMinutes(title, [], type),
            importance: 'Core',
            prerequisites: [],
            provenance: 'extracted',
            source_excerpt: title.slice(0, 140),
          };
        }),
      });
    }
  }

  return {
    subject: {
      name: subjectName,
      code: subjectCode,
      semester,
      credits,
      exam_date: null,
      provenance: subjectName ? 'extracted' : 'manual',
    },
    course_outcomes: courseOutcomes,
    practical_work: practicalWork,
    reference_materials: referenceMaterials,
    exam_info: {
      marks_distribution: marksDistribution,
      notes: '',
    },
    units,
    confidence: units.length > 0 ? 0.72 : 0.35,
    warnings: [
      'Parsed with built-in structured syllabus extractor. Review unit titles, topics, and missing optional fields before saving.',
    ],
  };
}
