import { describe, expect, it } from 'vitest';
import { ROUTES } from '@/lib/constants';
import {
  buildQuickSearchItems,
  filterQuickSearchItems,
} from '../quickSearch';

describe('quickSearch', () => {
  const sampleData = {
    navGroups: [
      {
        label: 'Execution',
        items: [
          {
            label: 'Study Planner',
            to: ROUTES.PLANNER,
            description: 'Plan daily and weekly study sessions.',
          },
          {
            label: 'Focus Timer',
            to: ROUTES.FOCUS,
            description: 'Run distraction-free Pomodoro study sessions.',
          },
        ],
      },
    ],
    subjects: [
      {
        id: 'sub-1',
        name: 'Linear Algebra',
        subject_code: 'MATH201',
        semester: 'Fall',
        color: '#2563EB',
      },
    ],
    exams: [
      {
        id: 'ex-1',
        exam_name: 'Linear Algebra Midterm',
        exam_type: 'Midterm',
        exam_date: '2026-12-05',
      },
    ],
    tasks: [
      {
        id: 'tk-1',
        title: 'Finish Eigenvalues worksheet',
        priority: 'High',
        status: 'To Do',
        due_date: '2026-12-01',
      },
      {
        id: 'tk-done',
        title: 'Completed Quiz Prep',
        priority: 'Low',
        status: 'Completed',
      },
    ],
    topics: [
      {
        id: 'tp-1',
        title: 'Eigenvalues & Eigenvectors',
        status: 'In Progress',
        subjectId: 'sub-1',
        subjectName: 'Linear Algebra',
      },
    ],
    documents: [
      {
        id: 'doc-1',
        file_name: 'MATH201_Syllabus_2026.pdf',
        document_kind: 'syllabus',
      },
    ],
  };

  it('indexes navigation pages, subjects, exams, active tasks, topics, and documents', () => {
    const items = buildQuickSearchItems(sampleData);

    expect(items.some((i) => i.id === `page:${ROUTES.PLANNER}`)).toBe(true);
    expect(items.some((i) => i.id === 'subject:sub-1' && i.to === '/subjects/sub-1')).toBe(
      true
    );
    expect(items.some((i) => i.id === 'exam:ex-1')).toBe(true);
    expect(items.some((i) => i.id === 'task:tk-1')).toBe(true);
    expect(items.some((i) => i.id === 'task:tk-done')).toBe(false);
    expect(items.some((i) => i.id === 'topic:tp-1' && i.to === '/subjects/sub-1')).toBe(true);
    expect(items.some((i) => i.id === 'document:doc-1' && i.to === ROUTES.DOCUMENTS)).toBe(true);
  });

  it('ranks prefix title matches ahead of subtitle matches and respects empty queries', () => {
    const items = buildQuickSearchItems(sampleData);

    expect(filterQuickSearchItems(items, '', 3)).toHaveLength(3);

    const results = filterQuickSearchItems(items, 'linear');
    expect(results.length).toBeGreaterThanOrEqual(2);
    expect(results[0].title).toBe('Linear Algebra');

    const focusMatch = filterQuickSearchItems(items, 'pomodoro');
    expect(focusMatch[0].to).toBe(ROUTES.FOCUS);
  });
});
