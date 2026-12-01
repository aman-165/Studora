import { supabase } from '@/lib/supabase';
import { commitApprovedSyllabusStructure } from '@/services/ai/academicStructureService';
import {
  processAndStoreAcademicInput,
  updateAcademicDocumentResult,
} from '@/services/ai/documentProcessingService';
import {
  extractAssignmentDeterministically,
  extractSemesterDeterministically,
} from '@/utils/academic/semesterAndAssignmentExtractor';
import { validateAndNormalizeSyllabusPayload } from '@/utils/academic/syllabusSchema';

const SEMESTER_COLORS = [
  '#2563EB',
  '#16A34A',
  '#7C3AED',
  '#D97706',
  '#0891B2',
  '#DB2777',
];

export async function analyzeSemesterDocument({
  userId,
  file = null,
  pastedText = '',
  existingSubjects = [],
  onProgress,
  signal,
}) {
  const processed = await processAndStoreAcademicInput({
    userId,
    file,
    pastedText,
    documentKind: 'semester_syllabus',
    onProgress,
    signal,
  });

  if (!processed.text && !processed.ocrImageBase64) {
    throw new Error('No readable semester syllabus content could be extracted.');
  }

  onProgress?.('analyzing', 'Detecting subjects, boundaries, and unit structures...');

  let mode = 'local_fallback';
  let parsedSemester = null;

  if (supabase && processed.text) {
    try {
      const { data, error } = await supabase.functions.invoke('academic-ai', {
        body: {
          action: 'analyze_semester',
          text: processed.text.slice(0, 70000),
        },
      });
      if (!error && Array.isArray(data?.data?.subjects) && data.data.subjects.length > 0) {
        mode = 'ai';
        parsedSemester = {
          semesterLabel: String(data.data.semester_label || ''),
          subjects: data.data.subjects.map((item, idx) => {
            const validated = validateAndNormalizeSyllabusPayload(item, {
              existingSubjects,
            });
            return {
              ...validated,
              tempId: `ai-sem-subj-${idx + 1}`,
              color: SEMESTER_COLORS[idx % SEMESTER_COLORS.length],
              included: !validated.duplicateMatch,
            };
          }),
          warnings: [],
        };
      }
    } catch {
      // Fallback below.
    }
  }

  if (!parsedSemester) {
    parsedSemester = extractSemesterDeterministically(processed.text, {
      existingSubjects,
    });
  }

  if (processed.documentRecordId && userId) {
    await updateAcademicDocumentResult(processed.documentRecordId, userId, {
      status: 'ready',
      structuredPayload: { subjectsCount: parsedSemester.subjects.length },
    });
  }

  return {
    ...parsedSemester,
    mode,
    documentRecordId: processed.documentRecordId,
  };
}

export async function commitApprovedSemester({
  userId,
  subjects = [],
  documentRecordId = null,
}) {
  const selected = subjects.filter(
    (s) => s.included !== false && String(s.subject?.name || '').trim()
  );

  if (selected.length === 0) {
    throw new Error('Select at least one subject with a valid name to create.');
  }

  const results = [];
  for (const item of selected) {
    const res = await commitApprovedSyllabusStructure({
      userId,
      draft: item,
      color: item.color || '#2563EB',
      documentRecordId,
    });
    results.push(res);
  }

  return {
    subjectsCreated: results.length,
    unitsCreated: results.reduce((sum, r) => sum + r.unitsCreated, 0),
    topicsCreated: results.reduce((sum, r) => sum + r.topicsCreated, 0),
  };
}

export async function extractAssignmentRequirements({
  userId,
  subjectId = null,
  file = null,
  pastedText = '',
  signal,
}) {
  const processed = await processAndStoreAcademicInput({
    userId,
    file,
    pastedText,
    documentKind: 'assignment',
    signal,
  });

  if (!processed.text && !processed.ocrImageBase64) {
    throw new Error('No readable assignment prompt or file content found.');
  }

  let mode = 'local_fallback';
  let result = null;

  if (supabase) {
    try {
      const { data, error } = await supabase.functions.invoke('academic-ai', {
        body: {
          action: 'extract_assignment',
          text: processed.text.slice(0, 70000),
          imageBase64: processed.ocrImageBase64 || undefined,
          mimeType: processed.ocrMimeType || undefined,
        },
      });
      if (!error && Array.isArray(data?.data?.subtasks)) {
        mode = 'ai';
        const due =
          data.data.due_date && /^\d{4}-\d{2}-\d{2}$/.test(data.data.due_date)
            ? data.data.due_date
            : null;
        result = {
          assignmentTitle: String(data.data.assignment_title || 'Imported Assignment'),
          dueDate: due,
          priority: data.data.priority || 'Medium',
          subtasks: data.data.subtasks.map((st, idx) => ({
            tempId: `ai-assign-${idx + 1}`,
            subject_id: subjectId || null,
            title: String(st.title || '').slice(0, 180),
            description: String(st.description || '').slice(0, 400),
            task_type: 'Assignment',
            priority: data.data.priority || 'Medium',
            due_date: due,
            estimated_duration: Math.max(10, Math.min(240, Number(st.estimated_minutes || 30))),
            selected: true,
          })),
        };
      }
    } catch {
      // Fallback below.
    }
  }

  if (!result) {
    if (!processed.text && processed.ocrImageBase64) {
      throw new Error(
        'Scanned assignment OCR requires configuring GEMINI_API_KEY or OPENAI_API_KEY on the academic-ai Edge Function.'
      );
    }
    result = extractAssignmentDeterministically(processed.text, { subjectId });
  }

  return {
    ...result,
    mode,
  };
}
