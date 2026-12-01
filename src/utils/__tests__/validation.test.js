import { describe, expect, it } from 'vitest';
import {
  assertServiceReady,
  sanitizeProfileUpdates,
  validateExamPayload,
  validateSessionPayload,
  validateSubjectPayload,
  validateTopicPayload,
} from '../validation';

describe('validation', () => {
  it('enforces client and user guards in assertServiceReady', () => {
    expect(() => assertServiceReady(null, 'u1')).toThrow(/not configured/i);
    expect(() => assertServiceReady({}, null)).toThrow(/signed in/i);
    expect(() => assertServiceReady({}, null, { requireUser: false })).not.toThrow();
  });

  it('allowlists profile updates and enforces numeric bounds', () => {
    const clean = sanitizeProfileUpdates({
      id: 'evil-id',
      email: 'spoof@example.com',
      full_name: '  Alex Rivera  ',
      weekly_study_goal_hours: '24',
      pomodoro_focus_minutes: 50,
    });

    expect(clean).toEqual({
      full_name: 'Alex Rivera',
      weekly_study_goal_hours: 24,
      pomodoro_focus_minutes: 50,
    });
    expect('id' in clean).toBe(false);
    expect('email' in clean).toBe(false);

    expect(() =>
      sanitizeProfileUpdates({ pomodoro_focus_minutes: 250 })
    ).toThrow(/between 1 and 180/i);
  });

  it('validates subject, exam, topic, and session payloads', () => {
    expect(() => validateSubjectPayload({ name: '   ' })).toThrow(/Subject name is required/);
    expect(() =>
      validateSubjectPayload({ name: 'Math', confidence_level: 9 })
    ).toThrow(/between 1 and 5/);

    const exam = validateExamPayload({
      subject_id: 's1',
      exam_name: ' Midterm ',
      exam_date: '2026-12-15',
    });
    expect(exam.exam_name).toBe('Midterm');
    expect(exam.exam_type).toBe('Final');

    const partialTopic = validateTopicPayload({ status: 'Completed' }, { partial: true });
    expect(partialTopic.status).toBe('Completed');
    expect(partialTopic.completed_at).toBeTruthy();

    const session = validateSessionPayload(
      { duration: '45', status: 'Completed', notes: ' Done ' },
      '2026-11-29'
    );
    expect(session.completed).toBe(true);
    expect(session.notes).toBe('Done');
    expect(session.session_date).toBe('2026-11-29');
  });
});
