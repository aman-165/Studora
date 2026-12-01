import { beforeEach, describe, expect, it, vi } from 'vitest';

const { capturedSelects, capturedLimits, mockFrom } = vi.hoisted(() => {
  const capturedSelects = {};
  const capturedLimits = {};

  const makeChain = (table) => {
    const chain = {
      select: vi.fn((cols) => {
        capturedSelects[table] = cols;
        return chain;
      }),
      eq: vi.fn(() => chain),
      neq: vi.fn(() => chain),
      order: vi.fn(() => chain),
      limit: vi.fn((n) => {
        capturedLimits[table] = n;
        return chain;
      }),
      then: (resolve) => resolve({ data: [], error: null }),
    };
    return chain;
  };

  const mockFrom = vi.fn((table) => makeChain(table));
  return { capturedSelects, capturedLimits, mockFrom };
});

vi.mock('@/lib/supabase', () => ({
  supabase: { from: mockFrom },
}));

import { fetchAnalyticsWorkspace } from '@/services/analyticsService';
import { fetchDashboardOverview } from '@/services/dashboardService';
import { fetchUserNotifications } from '@/services/notificationService';

describe('service narrow projections and query bounds', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.keys(capturedSelects).forEach((k) => delete capturedSelects[k]);
    Object.keys(capturedLimits).forEach((k) => delete capturedLimits[k]);
  });

  it('uses narrow projections and bounds on fetchDashboardOverview', async () => {
    await fetchDashboardOverview('user-1', 18);

    expect(capturedSelects.exams).not.toBe('*');
    expect(capturedSelects.tasks).not.toBe('*');
    expect(capturedSelects.study_sessions).not.toBe('*');
    expect(capturedLimits.tasks).toBe(500);
    expect(capturedLimits.study_sessions).toBe(1000);
  });

  it('uses narrow study_sessions projection and limits on fetchAnalyticsWorkspace', async () => {
    await fetchAnalyticsWorkspace('user-1', 18);

    expect(capturedSelects.study_sessions).toContain('session_date');
    expect(capturedSelects.study_sessions).not.toBe('*');
    expect(capturedLimits.study_sessions).toBe(1000);
    expect(capturedLimits.tasks).toBe(1000);
  });

  it('uses narrow topic projections and bounds on fetchUserNotifications', async () => {
    await fetchUserNotifications('user-1');

    expect(capturedSelects.subjects).not.toContain('*');
    expect(capturedSelects.subjects).toContain('next_revision_date');
    expect(capturedLimits.exams).toBe(100);
    expect(capturedLimits.tasks).toBe(200);
    expect(capturedLimits.study_sessions).toBe(200);
    expect(capturedLimits.subjects).toBe(100);
  });
});
