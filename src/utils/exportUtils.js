const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

/**
 * Escapes a single CSV cell according to RFC 4180 and neutralizes
 * spreadsheet formula prefixes on non-numeric strings.
 */
export function escapeCsvCell(value) {
  if (value === null || value === undefined) return '';

  let text = String(value);
  if (
    typeof value === 'string' &&
    FORMULA_PREFIX_RE.test(text) &&
    Number.isNaN(Number(text))
  ) {
    text = `'${text}`;
  }

  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

/**
 * Converts an array of row objects into a CSV string using column descriptors.
 */
export function buildCsv(columns, rows = []) {
  const header = columns.map((col) => escapeCsvCell(col.label)).join(',');
  const lines = rows.map((row) =>
    columns
      .map((col) => {
        const raw = typeof col.format === 'function' ? col.format(row) : row?.[col.key];
        return escapeCsvCell(raw);
      })
      .join(',')
  );
  return [header, ...lines].join('\n');
}

export function buildStudySessionsCsv(sessions = [], subjectMap = {}) {
  const columns = [
    { key: 'session_date', label: 'Date' },
    { key: 'start_time', label: 'Start Time' },
    {
      key: 'subject',
      label: 'Subject',
      format: (row) => subjectMap[row.subject_id]?.name || '',
    },
    { key: 'session_type', label: 'Type' },
    { key: 'duration', label: 'Duration (min)' },
    { key: 'priority', label: 'Priority' },
    { key: 'status', label: 'Status' },
    {
      key: 'completed',
      label: 'Completed',
      format: (row) => (row.completed ? 'Yes' : 'No'),
    },
    { key: 'notes', label: 'Notes' },
  ];
  return buildCsv(columns, sessions);
}

export function buildTasksCsv(tasks = [], subjectMap = {}) {
  const columns = [
    { key: 'title', label: 'Title' },
    {
      key: 'subject',
      label: 'Subject',
      format: (row) => subjectMap[row.subject_id]?.name || '',
    },
    { key: 'task_type', label: 'Type' },
    { key: 'priority', label: 'Priority' },
    { key: 'status', label: 'Status' },
    { key: 'due_date', label: 'Due Date' },
    { key: 'estimated_duration', label: 'Estimated (min)' },
    { key: 'completed_at', label: 'Completed At' },
    { key: 'description', label: 'Description' },
  ];
  return buildCsv(columns, tasks);
}

export function buildExamsCsv(exams = [], subjectMap = {}) {
  const columns = [
    { key: 'exam_name', label: 'Exam Name' },
    {
      key: 'subject',
      label: 'Subject',
      format: (row) => subjectMap[row.subject_id]?.name || '',
    },
    { key: 'exam_type', label: 'Exam Type' },
    { key: 'exam_date', label: 'Exam Date' },
    { key: 'exam_time', label: 'Exam Time' },
    { key: 'notes', label: 'Notes' },
  ];
  return buildCsv(columns, exams);
}

export function buildSyllabusCsv(subjects = []) {
  const rows = [];
  for (const subject of subjects) {
    const units = subject.units || [];
    if (units.length === 0) {
      rows.push({
        subject_name: subject.name,
        subject_code: subject.subject_code || '',
        semester: subject.semester || '',
        difficulty: subject.difficulty || '',
        confidence_level: subject.confidence_level ?? '',
        unit_number: '',
        unit_title: '',
        topic_title: '',
        topic_status: '',
        topic_difficulty: '',
        estimated_duration: '',
        revision_stage: '',
        next_revision_date: '',
        last_revised_at: '',
        completed_at: '',
      });
      continue;
    }

    for (const unit of units) {
      const topics = unit.topics || [];
      if (topics.length === 0) {
        rows.push({
          subject_name: subject.name,
          subject_code: subject.subject_code || '',
          semester: subject.semester || '',
          difficulty: subject.difficulty || '',
          confidence_level: subject.confidence_level ?? '',
          unit_number: unit.unit_number ?? '',
          unit_title: unit.title || '',
          topic_title: '',
          topic_status: '',
          topic_difficulty: '',
          estimated_duration: '',
          revision_stage: '',
          next_revision_date: '',
          last_revised_at: '',
          completed_at: '',
        });
        continue;
      }

      for (const topic of topics) {
        rows.push({
          subject_name: subject.name,
          subject_code: subject.subject_code || '',
          semester: subject.semester || '',
          difficulty: subject.difficulty || '',
          confidence_level: subject.confidence_level ?? '',
          unit_number: unit.unit_number ?? '',
          unit_title: unit.title || '',
          topic_title: topic.title || '',
          topic_status: topic.status || '',
          topic_difficulty: topic.difficulty || '',
          estimated_duration: topic.estimated_duration ?? '',
          revision_stage: topic.revision_stage ?? topic.revision_count ?? 0,
          next_revision_date: topic.next_revision_date || topic.next_revision_at || '',
          last_revised_at: topic.last_revised_at || '',
          completed_at: topic.completed_at || '',
        });
      }
    }
  }

  const columns = [
    { key: 'subject_name', label: 'Subject' },
    { key: 'subject_code', label: 'Code' },
    { key: 'semester', label: 'Semester' },
    { key: 'difficulty', label: 'Subject Difficulty' },
    { key: 'confidence_level', label: 'Confidence (1-5)' },
    { key: 'unit_number', label: 'Unit #' },
    { key: 'unit_title', label: 'Unit Title' },
    { key: 'topic_title', label: 'Topic' },
    { key: 'topic_status', label: 'Status' },
    { key: 'topic_difficulty', label: 'Topic Difficulty' },
    { key: 'estimated_duration', label: 'Estimated (min)' },
    { key: 'revision_stage', label: 'Revision Stage' },
    { key: 'next_revision_date', label: 'Next Revision' },
    { key: 'last_revised_at', label: 'Last Revised At' },
    { key: 'completed_at', label: 'Completed At' },
  ];

  return buildCsv(columns, rows);
}

export function buildQuestionBankCsv(questions = [], subjectMap = {}) {
  const columns = [
    {
      key: 'subject',
      label: 'Subject',
      format: (row) => subjectMap[row.subject_id]?.name || '',
    },
    { key: 'question_type', label: 'Type' },
    { key: 'difficulty', label: 'Difficulty' },
    { key: 'marks', label: 'Marks' },
    { key: 'provenance', label: 'Provenance' },
    { key: 'question_text', label: 'Question' },
    { key: 'answer_text', label: 'Model Answer' },
    { key: 'tags', label: 'Tags' },
    { key: 'practice_count', label: 'Practice Count' },
    { key: 'correct_count', label: 'Correct Count' },
  ];
  return buildCsv(columns, questions);
}

/**
 * Formats all user records into a structured JSON backup payload.
 */
export function buildFullBackupJson({
  profile = null,
  subjects = [],
  exams = [],
  tasks = [],
  study_sessions = [],
  study_goals = [],
  topic_questions = [],
  academic_documents = [],
  topic_study_materials = [],
  quiz_attempts = [],
  exportedAt = new Date().toISOString(),
}) {
  const topicCount = subjects.reduce(
    (sum, s) =>
      sum + (s.units || []).reduce((uSum, u) => uSum + (u.topics || []).length, 0),
    0
  );

  return JSON.stringify(
    {
      schemaVersion: 2,
      exportedAt,
      counts: {
        subjects: subjects.length,
        topics: topicCount,
        exams: exams.length,
        tasks: tasks.length,
        study_sessions: study_sessions.length,
        study_goals: study_goals.length,
        topic_questions: topic_questions.length,
        academic_documents: academic_documents.length,
        topic_study_materials: topic_study_materials.length,
        quiz_attempts: quiz_attempts.length,
      },
      data: {
        profile,
        subjects,
        exams,
        tasks,
        study_sessions,
        study_goals,
        topic_questions,
        academic_documents,
        topic_study_materials,
        quiz_attempts,
      },
    },
    null,
    2
  );
}

/**
 * Validates the structure of an exported STUDORA JSON backup file.
 */
export function validateBackupPayload(rawJson) {
  try {
    const parsed = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
    if (!parsed || typeof parsed !== 'object' || !parsed.data || typeof parsed.data !== 'object') {
      return { valid: false, error: 'Missing top-level backup data object.' };
    }

    const schemaVersion = Number(parsed.schemaVersion || 0);
    if (!schemaVersion || schemaVersion < 1) {
      return { valid: false, error: 'Unsupported or missing backup schemaVersion.' };
    }

    const data = parsed.data;
    const subjects = Array.isArray(data.subjects) ? data.subjects : [];
    const exams = Array.isArray(data.exams) ? data.exams : [];
    const tasks = Array.isArray(data.tasks) ? data.tasks : [];
    const sessions = Array.isArray(data.study_sessions) ? data.study_sessions : [];
    const goals = Array.isArray(data.study_goals) ? data.study_goals : [];
    const questions = Array.isArray(data.topic_questions) ? data.topic_questions : [];
    const documents = Array.isArray(data.academic_documents) ? data.academic_documents : [];
    const materials = Array.isArray(data.topic_study_materials) ? data.topic_study_materials : [];
    const quizzes = Array.isArray(data.quiz_attempts) ? data.quiz_attempts : [];

    const warnings = [];
    if (schemaVersion === 1) {
      warnings.push('Legacy v1 backup detected (does not include Question Bank, Documents, or Quiz Attempts).');
    }

    const topicCount = subjects.reduce(
      (sum, s) =>
        sum + (s.units || []).reduce((uSum, u) => uSum + (u.topics || []).length, 0),
      0
    );

    return {
      valid: true,
      schemaVersion,
      exportedAt: parsed.exportedAt || null,
      counts: {
        subjects: subjects.length,
        topics: topicCount,
        exams: exams.length,
        tasks: tasks.length,
        study_sessions: sessions.length,
        study_goals: goals.length,
        topic_questions: questions.length,
        academic_documents: documents.length,
        topic_study_materials: materials.length,
        quiz_attempts: quizzes.length,
      },
      warnings,
      error: null,
    };
  } catch {
    return { valid: false, error: 'File is not valid JSON.' };
  }
}

/**
 * Triggers a browser file download from an in-memory string payload.
 */
export function downloadTextFile(filename, content, mimeType = 'text/plain;charset=utf-8') {
  const payload = mimeType.startsWith('text/csv') ? `\uFEFF${content}` : content;
  const blob = new Blob([payload], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
