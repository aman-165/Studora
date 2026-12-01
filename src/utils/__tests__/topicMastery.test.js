import { describe, expect, it } from 'vitest';
import {
  detectForgottenTopics,
  evaluateTopicMastery,
} from '../topicMastery';

describe('topicMastery', () => {
  it('distinguishes Mastered topics from newly completed or low-confidence topics', () => {
    const today = '2026-11-29';

    const weakCompleted = evaluateTopicMastery(
      {
        title: 'Dynamic Programming',
        status: 'Completed',
        difficulty: 'Hard',
        confidence_rating: 2,
        revision_stage: 0,
        completed_at: '2026-11-28T10:00:00Z',
      },
      { todayStr: today }
    );
    expect(weakCompleted.tier).not.toBe('Mastered');
    expect(weakCompleted.isDecaying).toBe(true);

    const mastered = evaluateTopicMastery(
      {
        title: 'Binary Trees',
        status: 'Completed',
        difficulty: 'Medium',
        confidence_rating: 5,
        revision_stage: 2,
        last_revised_at: '2026-11-27T10:00:00Z',
      },
      { todayStr: today }
    );
    expect(mastered.tier).toBe('Mastered');
    expect(mastered.score).toBeGreaterThanOrEqual(85);
    expect(mastered.isDecaying).toBe(false);
  });

  it('detects topics decaying due to age without revision or overdue review', () => {
    const forgotten = detectForgottenTopics(
      [
        {
          id: 's1',
          name: 'Networks',
          confidence_level: 3,
          units: [
            {
              unit_number: 2,
              topics: [
                {
                  id: 't-stale',
                  title: 'TCP Congestion Control',
                  status: 'Completed',
                  difficulty: 'Hard',
                  confidence_rating: 4,
                  completed_at: '2026-11-10T09:00:00Z',
                },
                {
                  id: 't-fresh',
                  title: 'UDP Header',
                  status: 'Completed',
                  difficulty: 'Easy',
                  confidence_rating: 5,
                  revision_stage: 2,
                  last_revised_at: '2026-11-28T09:00:00Z',
                },
              ],
            },
          ],
        },
      ],
      { todayStr: '2026-11-29' }
    );

    expect(forgotten).toHaveLength(1);
    expect(forgotten[0].id).toBe('t-stale');
    expect(forgotten[0].mastery.decayReason).toContain('days');
  });
});
