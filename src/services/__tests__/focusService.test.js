import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  mockUpdate,
  mockInsert,
  mockTopicUpdate,
  mockFrom,
  updateResult,
  insertResult,
} = vi.hoisted(() => {
  const updateResult = { data: null, error: null };
  const insertResult = { data: { id: 'new-session-1' }, error: null };

  const mockUpdate = vi.fn(() => {
    const chain = {
      eq: vi.fn(() => chain),
      select: vi.fn(() => ({
        maybeSingle: vi.fn(async () => updateResult),
      })),
    };
    return chain;
  });

  const mockInsert = vi.fn(() => ({
    select: vi.fn(() => ({
      single: vi.fn(async () => insertResult),
    })),
  }));

  const mockTopicUpdate = vi.fn(() => ({
    eq: vi.fn(async () => ({ error: null })),
  }));

  const mockFrom = vi.fn((table) => {
    if (table === 'study_sessions') {
      return {
        update: mockUpdate,
        insert: mockInsert,
      };
    }
    if (table === 'topics') {
      return {
        update: mockTopicUpdate,
      };
    }
    throw new Error(`Unexpected table ${table}`);
  });

  return {
    mockUpdate,
    mockInsert,
    mockTopicUpdate,
    mockFrom,
    updateResult,
    insertResult,
  };
});

vi.mock('@/lib/supabase', () => ({
  supabase: { from: mockFrom },
}));

import { saveCompletedFocusSession } from '@/services/focusService';

describe('saveCompletedFocusSession', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    updateResult.data = null;
    updateResult.error = null;
    insertResult.data = { id: 'new-session-1' };
    insertResult.error = null;
  });

  it('updates an existing uncompleted planned session instead of inserting a duplicate', async () => {
    updateResult.data = { id: 'planned-42', status: 'Completed', completed: true };

    const saved = await saveCompletedFocusSession('user-1', {
      planned_session_id: 'planned-42',
      subject_id: 'subj-1',
      topic_id: 'topic-9',
      duration: 45,
      notes: 'Dynamic Programming',
      markTopicCompleted: true,
    });

    expect(saved).toEqual(updateResult.data);
    expect(mockUpdate).toHaveBeenCalledTimes(1);
    expect(mockInsert).not.toHaveBeenCalled();
    expect(mockTopicUpdate).toHaveBeenCalledTimes(1);
  });

  it('falls back to inserting a new record when planned_session_id is not provided', async () => {
    const saved = await saveCompletedFocusSession('user-1', {
      subject_id: 'subj-1',
      duration: 25,
      session_type: 'Pomodoro',
    });

    expect(saved).toEqual(insertResult.data);
    expect(mockUpdate).not.toHaveBeenCalled();
    expect(mockInsert).toHaveBeenCalledTimes(1);
  });

  it('falls back to inserting if planned session was already completed or missing', async () => {
    updateResult.data = null;

    const saved = await saveCompletedFocusSession('user-1', {
      planned_session_id: 'planned-already-done',
      duration: 25,
    });

    expect(mockUpdate).toHaveBeenCalledTimes(1);
    expect(mockInsert).toHaveBeenCalledTimes(1);
    expect(saved).toEqual(insertResult.data);
  });
});
