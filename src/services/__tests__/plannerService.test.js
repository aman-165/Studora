import { beforeEach, describe, expect, it, vi } from 'vitest';

const { capturedSelects, mockFrom } = vi.hoisted(() => {
  const capturedSelects = {};

  const makeQueryChain = (table) => {
    const chain = {
      select: vi.fn((cols) => {
        capturedSelects[table] = cols;
        return chain;
      }),
      eq: vi.fn(() => chain),
      neq: vi.fn(() => chain),
      order: vi.fn(() => chain),
      limit: vi.fn(() => chain),
      update: vi.fn(() => chain),
      delete: vi.fn(() => chain),
      single: vi.fn(async () => ({ data: { id: 'ok' }, error: null })),
      then: (resolve) => resolve({ data: [], error: null }),
    };
    return chain;
  };

  const mockFrom = vi.fn((table) => makeQueryChain(table));
  return { capturedSelects, mockFrom };
});

vi.mock('@/lib/supabase', () => ({
  supabase: { from: mockFrom },
}));

import {
  deleteStudySession,
  fetchPlannerWorkspace,
} from '@/services/plannerService';

describe('plannerService hardening & revision projection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.keys(capturedSelects).forEach((k) => delete capturedSelects[k]);
  });

  it('includes full topic fields (including next_revision_date) in fetchPlannerWorkspace', async () => {
    await fetchPlannerWorkspace('user-1');

    expect(capturedSelects.subjects).toBeTruthy();
    expect(capturedSelects.subjects).toContain('topics ( * )');
    expect(capturedSelects.study_sessions).not.toBe('*');
  });

  it('requires authenticated userId before deleting study sessions', async () => {
    await expect(deleteStudySession('session-1', null)).rejects.toThrow(
      /signed in/i
    );
  });
});
