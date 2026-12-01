import { describe, expect, it } from 'vitest';
import {
  buildCsv,
  buildFullBackupJson,
  buildQuestionBankCsv,
  buildStudySessionsCsv,
  buildSyllabusCsv,
  escapeCsvCell,
  validateBackupPayload,
} from '../exportUtils';

describe('exportUtils', () => {
  it('escapes quotes, commas, newlines, and formula prefixes safely', () => {
    expect(escapeCsvCell(null)).toBe('');
    expect(escapeCsvCell('Math, Unit 1')).toBe('"Math, Unit 1"');
    expect(escapeCsvCell('He said "Revise"')).toBe('"He said ""Revise"""');
    expect(escapeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(escapeCsvCell(-42)).toBe('-42');

    const csv = buildCsv(
      [
        { key: 'name', label: 'Name' },
        { key: 'notes', label: 'Notes' },
      ],
      [{ name: 'Algorithms', notes: 'Line 1\nLine 2' }]
    );
    expect(csv).toBe('Name,Notes\nAlgorithms,"Line 1\nLine 2"');
  });

  it('builds CSV exports for study sessions and nested syllabus topics', () => {
    const subjectMap = { s1: { id: 's1', name: 'Operating Systems' } };
    const sessionsCsv = buildStudySessionsCsv(
      [
        {
          session_date: '2026-11-28',
          start_time: '09:00',
          subject_id: 's1',
          session_type: 'Pomodoro',
          duration: 50,
          priority: 'High',
          status: 'Completed',
          completed: true,
          notes: 'Deadlocks review',
        },
      ],
      subjectMap
    );

    expect(sessionsCsv).toContain('Date,Start Time,Subject,Type,Duration (min)');
    expect(sessionsCsv).toContain(
      '2026-11-28,09:00,Operating Systems,Pomodoro,50,High,Completed,Yes,Deadlocks review'
    );

    const syllabusCsv = buildSyllabusCsv([
      {
        name: 'Operating Systems',
        subject_code: 'CS301',
        semester: 'Fall',
        difficulty: 'Hard',
        confidence_level: 3,
        units: [
          {
            unit_number: 2,
            title: 'Concurrency',
            topics: [
              {
                title: 'Semaphores',
                status: 'Completed',
                difficulty: 'Medium',
                estimated_duration: 45,
                revision_stage: 2,
                next_revision_date: '2026-12-02',
                last_revised_at: '2026-11-26T10:00:00Z',
                completed_at: '2026-11-25T10:00:00Z',
              },
            ],
          },
        ],
      },
      {
        name: 'Databases',
        units: [],
      },
    ]);

    const lines = syllabusCsv.split('\n');
    expect(lines).toHaveLength(3);
    expect(lines[1]).toContain(
      'Operating Systems,CS301,Fall,Hard,3,2,Concurrency,Semaphores,Completed,Medium,45,2,2026-12-02,2026-11-26T10:00:00Z'
    );
    expect(lines[2]).toContain('Databases');
  });

  it('builds structured JSON full backup with all entity counts and validates payloads', () => {
    const raw = buildFullBackupJson({
      profile: { id: 'u1', full_name: 'Alex', weekly_study_goal_hours: 20 },
      subjects: [
        {
          id: 's1',
          name: 'Physics',
          units: [{ id: 'u1', topics: [{ id: 't1' }, { id: 't2' }] }],
        },
      ],
      exams: [{ id: 'e1', exam_name: 'Midterm' }],
      tasks: [{ id: 'tk1', title: 'Problem Set' }],
      study_sessions: [{ id: 'ss1', duration: 25 }],
      study_goals: [],
      topic_questions: [{ id: 'q1', subject_id: 's1', question_text: 'Derive Gauss Law', marks: 10 }],
      academic_documents: [{ id: 'd1', title: 'Syllabus PDF' }],
      topic_study_materials: [{ id: 'm1', title: 'Formula Sheet' }],
      quiz_attempts: [{ id: 'qa1', score_pct: 85 }],
      exportedAt: '2026-11-28T12:00:00.000Z',
    });

    const parsed = JSON.parse(raw);
    expect(parsed.schemaVersion).toBe(2);
    expect(parsed.exportedAt).toBe('2026-11-28T12:00:00.000Z');
    expect(parsed.counts).toEqual({
      subjects: 1,
      topics: 2,
      exams: 1,
      tasks: 1,
      study_sessions: 1,
      study_goals: 0,
      topic_questions: 1,
      academic_documents: 1,
      topic_study_materials: 1,
      quiz_attempts: 1,
    });
    expect(parsed.data.profile.full_name).toBe('Alex');
    expect(parsed.data.topic_questions).toHaveLength(1);

    const verified = validateBackupPayload(raw);
    expect(verified.valid).toBe(true);
    expect(verified.counts.quiz_attempts).toBe(1);
    expect(validateBackupPayload('{invalid json').valid).toBe(false);

    const qCsv = buildQuestionBankCsv(parsed.data.topic_questions, {
      s1: { id: 's1', name: 'Physics' },
    });
    expect(qCsv).toContain('Subject,Type,Difficulty,Marks');
    expect(qCsv).toContain('Derive Gauss Law');
  });
});
