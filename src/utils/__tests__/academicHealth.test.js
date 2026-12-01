import { describe, expect, it } from 'vitest';
import { calculateAcademicHealth, predictExamRisk } from '../academicHealth';

describe('academicHealth & predictExamRisk', () => {
  it('flags Critical exam risk when required daily pace exceeds recent pace with collisions', () => {
    const risk = predictExamRisk({
      subjectName: 'Operating Systems',
      daysRemaining: 4,
      totalTopics: 10,
      pendingTopics: 7,
      completionPercentage: 30,
      confidenceLevel: 2,
      recent14DayMinutes: 120,
      remainingEstimatedMinutes: 600,
      upcomingCollisions: 2,
      missedSessionsCount: 2,
    });

    expect(risk.category).toBe('Critical');
    expect(risk.tone).toBe('danger');
    expect(risk.requiredDailyHours).toBe(2.5);
    expect(risk.explanation.toLowerCase()).toContain('operating systems is critical');
  });

  it('marks well-paced high-confidence subjects as Safe', () => {
    const risk = predictExamRisk({
      subjectName: 'Discrete Math',
      daysRemaining: 14,
      totalTopics: 10,
      pendingTopics: 1,
      completionPercentage: 90,
      confidenceLevel: 5,
      recent14DayMinutes: 840, // 1h/day
      remainingEstimatedMinutes: 60,
    });

    expect(risk.category).toBe('Safe');
    expect(risk.projectedCompletionPct).toBe(100);
  });

  it('computes unified Academic Health Score and status band', () => {
    const strong = calculateAcademicHealth({
      subjects: [
        { completionPercentage: 85, confidence_level: 4 },
        { completionPercentage: 90, confidence_level: 5 },
      ],
      upcomingExams: [{ readinessScore: 88 }],
      studyHoursThisWeek: 18,
      weeklyGoalHours: 18,
      currentStreak: 7,
      overdueTasksCount: 0,
    });
    expect(strong.score).toBeGreaterThanOrEqual(80);
    expect(strong.status).toBe('Excellent');

    const strained = calculateAcademicHealth({
      subjects: [{ completionPercentage: 25, confidence_level: 2 }],
      upcomingExams: [{ readinessScore: 30 }],
      studyHoursThisWeek: 2,
      weeklyGoalHours: 20,
      currentStreak: 0,
      overdueTasksCount: 4,
    });
    expect(strained.score).toBeLessThan(40);
    expect(strained.status).toBe('At Risk');
  });
});
