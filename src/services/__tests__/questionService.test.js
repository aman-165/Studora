import { beforeEach, describe, expect, it, vi } from 'vitest';

const { insertMock } = vi.hoisted(() => ({
  insertMock: vi.fn(),
}));

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: vi.fn(() => ({
      insert: insertMock,
    })),
  },
}));

import { bulkInsertTopicQuestions } from '@/services/questionService';

describe('questionService bulkInsertTopicQuestions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('falls back to core 006 columns when 009 provenance columns are absent (PGRST204)', async () => {
    insertMock
      .mockReturnValueOnce({
        select: vi.fn().mockResolvedValue({
          data: null,
          error: { code: 'PGRST204', message: "Could not find the 'source_type' column" },
        }),
      })
      .mockReturnValueOnce({
        select: vi.fn().mockResolvedValue({
          data: [{ id: 'q1', question_text: 'Explain paging' }],
          error: null,
        }),
      });

    const saved = await bulkInsertTopicQuestions('u1', [
      {
        subject_id: 's1',
        unit_id: 'unit1',
        question_text: 'Explain paging',
        source_type: 'extracted',
      },
    ]);

    expect(saved).toHaveLength(1);
    expect(insertMock).toHaveBeenCalledTimes(2);
    expect(insertMock.mock.calls[1][0][0]).not.toHaveProperty('source_type');
    expect(insertMock.mock.calls[1][0][0]).not.toHaveProperty('unit_id');
  });

  it('surfaces explicit migration guidance when topic_questions table does not exist (42P01)', async () => {
    insertMock.mockReturnValueOnce({
      select: vi.fn().mockResolvedValue({
        data: null,
        error: { code: '42P01', message: 'relation "public.topic_questions" does not exist' },
      }),
    });

    await expect(
      bulkInsertTopicQuestions('u1', [
        { subject_id: 's1', question_text: 'Explain paging' },
      ])
    ).rejects.toThrow(/ALL_IN_ONE_SETUP\.sql/i);
  });
});
