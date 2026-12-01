import { extractSyllabusDeterministically } from '@/utils/academic/localSyllabusExtractor';
import { validateAndNormalizeSyllabusPayload } from '@/utils/academic/syllabusSchema';

const SEMESTER_PALETTE = [
  '#2563EB',
  '#16A34A',
  '#7C3AED',
  '#D97706',
  '#0891B2',
  '#DB2777',
];

/**
 * Splits a multi-subject semester document into subject blocks and runs
 * schema validation + duplicate detection for each subject.
 */
export function extractSemesterDeterministically(
  rawText = '',
  { existingSubjects = [] } = {}
) {
  const text = String(rawText || '').trim();
  if (!text) {
    return {
      semesterLabel: '',
      subjects: [],
      warnings: ['No readable semester syllabus text provided.'],
    };
  }

  const semHeaderMatch = text.match(/\b(semester\s*[:\-]?\s*(?:[IVX]+|\d+|[A-Za-z]+\s+\d{4}))\b/i);
  const globalSemester = semHeaderMatch
    ? semHeaderMatch[1].replace(/^semester\s*[:\-]?\s*/i, 'Semester ').trim()
    : '';

  const lines = text.split(/\r?\n/);
  const segments = [];
  let currentLines = [];

  const hasSubstantiveContent = (prevLines) =>
    prevLines.some((l) =>
      /\b(?:unit|module|chapter|course\s*title|subject\s*name|course\s*name)\b/i.test(
        l
      )
    );

  const isSubjectBoundary = (line, prevLines) => {
    const trimmed = line.trim();
    if (!trimmed || !hasSubstantiveContent(prevLines)) return false;
    if (/^(?:course\s*title|subject\s*name|course\s*name|subject)\s*[:\-]/i.test(trimmed)) {
      return true;
    }
    if (/^(?:course|subject)\s+\d+\s*[:\-]/i.test(trimmed)) {
      return true;
    }
    if (/^===\s*.+|^\*\*\s*Subject\s*:/i.test(trimmed)) {
      return true;
    }
    return false;
  };

  for (const line of lines) {
    if (isSubjectBoundary(line, currentLines) && currentLines.length > 0) {
      segments.push(currentLines.join('\n'));
      currentLines = [line];
    } else {
      currentLines.push(line);
    }
  }
  if (currentLines.length > 0) {
    segments.push(currentLines.join('\n'));
  }

  const normalizedSubjects = segments
    .map((segment, idx) => {
      const parsed = extractSyllabusDeterministically(segment);
      if (globalSemester && !parsed.subject.semester) {
        parsed.subject.semester = globalSemester;
      }
      const validated = validateAndNormalizeSyllabusPayload(parsed, {
        existingSubjects,
      });
      return {
        ...validated,
        tempId: `sem-subj-${idx + 1}`,
        color: SEMESTER_PALETTE[idx % SEMESTER_PALETTE.length],
        included: !validated.duplicateMatch,
      };
    })
    .filter((s) => s.subject.name || s.units.length > 0);

  return {
    semesterLabel: globalSemester,
    subjects: normalizedSubjects,
    warnings:
      normalizedSubjects.length <= 1
        ? [
            'Only 1 subject section detected. To separate subjects cleanly offline, prefix each subject with "Course Title:" or "Subject:".',
          ]
        : [],
  };
}

/**
 * Parses an assignment brief / rubric into an editable list of requirement subtasks.
 * Never fabricates due dates when missing from the source document.
 */
export function extractAssignmentDeterministically(
  rawText = '',
  { subjectId = null } = {}
) {
  const text = String(rawText || '').trim();
  if (!text) {
    return {
      assignmentTitle: '',
      dueDate: null,
      priority: 'Medium',
      subtasks: [],
    };
  }

  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const titleMatch = text.match(
    /(?:assignment|project|lab|homework)\s*(?:title|name)?\s*[:\-]\s*([^\n]{3,120})/i
  );
  const assignmentTitle = titleMatch
    ? titleMatch[1].trim()
    : lines[0].slice(0, 120);

  const isoDateMatch = text.match(/(?:due(?:\s*date)?|deadline|submit\s*by)\s*[:\-]?\s*(\d{4}-\d{2}-\d{2})/i);
  const dueDate = isoDateMatch ? isoDateMatch[1] : null;
  const isUrgent = /\b(urgent|mandatory|graded|final\s+submission)\b/i.test(text);

  const subtasks = [];
  for (const line of lines) {
    if (
      /^(?:\d+[.)]|[-*•]|part\s+[a-z0-9]+|task\s+\d+|requirement\s+\d+)\s*[:\-)]?/i.test(
        line
      )
    ) {
      const cleaned = line
        .replace(/^(?:\d+[.)]|[-*•]|(?:part|task|requirement)\s+[a-z0-9]+\s*[:\-)]?)\s*/i, '')
        .trim();
      if (cleaned.length < 6) continue;
      subtasks.push({
        tempId: `assign-sub-${subtasks.length + 1}`,
        subject_id: subjectId || null,
        title: cleaned.slice(0, 180),
        description: assignmentTitle ? `Part of ${assignmentTitle}` : '',
        task_type: 'Assignment',
        priority: isUrgent ? 'High' : 'Medium',
        due_date: dueDate,
        estimated_duration: cleaned.length > 90 ? 45 : 30,
        selected: true,
      });
    }
  }

  if (subtasks.length === 0 && assignmentTitle) {
    subtasks.push(
      {
        tempId: 'assign-sub-1',
        subject_id: subjectId || null,
        title: `Review requirements & plan: ${assignmentTitle}`.slice(0, 180),
        description: text.slice(0, 300),
        task_type: 'Assignment',
        priority: isUrgent ? 'High' : 'Medium',
        due_date: dueDate,
        estimated_duration: 25,
        selected: true,
      },
      {
        tempId: 'assign-sub-2',
        subject_id: subjectId || null,
        title: `Complete & verify deliverable: ${assignmentTitle}`.slice(0, 180),
        description: '',
        task_type: 'Assignment',
        priority: isUrgent ? 'High' : 'Medium',
        due_date: dueDate,
        estimated_duration: 45,
        selected: true,
      }
    );
  }

  return {
    assignmentTitle,
    dueDate,
    priority: isUrgent ? 'High' : 'Medium',
    subtasks: subtasks.slice(0, 15),
  };
}
