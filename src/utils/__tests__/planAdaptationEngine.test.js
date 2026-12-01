import { describe, expect, it } from 'vitest';
import {
  analyzePlanAdaptation,
  identifyWeakTopics,
} from '@/utils/academic/planAdaptationEngine';

describe('planAdaptationEngine', () => {
  it('detects weak topics from recall accuracy, low confidence, and Needs Revision status', () => {
    const weak = identifyWeakTopics({
      subjects: [
        {
          id: 's1',
          name: 'OS',
          units: [
            {
              unit_number: 1,
              topics: [
                { id: 't1', title: 'Deadlocks', recall_accuracy: 45, confidence_rating: 2 },
                { id: 't2', title: 'Overview', status: 'Completed', recall_accuracy: 95, confidence_rating: 5 },
              ],
            },
          ],
        },
      ],
    });

    expect(weak).toHaveLength(1);
    expect(weak[0].topicId).toBe('t1');
    expect(weak[0].signalSummary).toContain('45% recall');
  });

  it('proposes approval-gated catch-up changes for missed sessions and weak topics', () => {
    const proposal = analyzePlanAdaptation({
      subjects: [
        {
          id: 's1',
          name: 'OS',
          pendingTopics: 1,
          effectiveExamDate: '2026-12-05',
          units: [
            {
              unit_number: 1,
              topics: [
                { id: 't1', title: 'Virtual Memory', recall_accuracy: 50, status: 'Needs Revision' },
              ],
            },
          ],
        },
      ],
      sessions: [
        {
          id: 'ses1',
          subject_id: 's1',
          session_date: '2026-11-27',
          duration: 45,
          status: 'Missed',
          completed: false,
          notes: 'Scheduling Lab',
        },
      ],
      todayStr: '2026-11-29',
    });

    expect(proposal.needsAdaptation).toBe(true);
    expect(proposal.proposedChanges.some((c) => c.action === 'reschedule')).toBe(true);
    expect(proposal.proposedChanges.some((c) => c.action === 'insert')).toBe(true);
  });
});
