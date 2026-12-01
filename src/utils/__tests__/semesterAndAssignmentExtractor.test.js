import { describe, expect, it } from 'vitest';
import {
  extractAssignmentDeterministically,
  extractSemesterDeterministically,
} from '@/utils/academic/semesterAndAssignmentExtractor';

describe('semesterAndAssignmentExtractor', () => {
  it('splits a semester syllabus into subjects, detects duplicates, and assigns colors', () => {
    const raw = `
      Semester: Semester 5

      Course Title: Operating Systems
      Course Code: CS502
      Unit 1: Processes
      - CPU Scheduling

      Course Title: Computer Networks
      Course Code: CS504
      Unit 1: Data Link Layer
      - Framing & Error Detection
    `;

    const result = extractSemesterDeterministically(raw, {
      existingSubjects: [{ id: 's1', name: 'Operating Systems', subject_code: 'CS502' }],
    });

    expect(result.subjects).toHaveLength(2);
    expect(result.subjects[0].duplicateMatch?.id).toBe('s1');
    expect(result.subjects[0].included).toBe(false);
    expect(result.subjects[1].subject.name).toBe('Computer Networks');
    expect(result.subjects[1].included).toBe(true);
  });

  it('extracts assignment subtasks and preserves missing dates as null', () => {
    const prompt = `
      Assignment Title: Build LR Parser
      1. Tokenize input arithmetic expressions
      2. Construct SLR parsing table and trace sample input
    `;

    const parsed = extractAssignmentDeterministically(prompt, { subjectId: 's1' });
    expect(parsed.assignmentTitle).toBe('Build LR Parser');
    expect(parsed.dueDate).toBeNull();
    expect(parsed.subtasks).toHaveLength(2);
    expect(parsed.subtasks[0].task_type).toBe('Assignment');
  });
});
