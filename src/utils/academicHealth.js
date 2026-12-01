/**
 * Forecasts exam-day risk using real study pace vs remaining workload,
 * topic confidence, missed sessions, and overlapping exam collisions.
 * Categories: 'Safe' | 'Moderate' | 'At Risk' | 'Critical'
 */
export function predictExamRisk({
  subjectName = 'This subject',
  daysRemaining = null,
  totalTopics = 0,
  pendingTopics = 0,
  completionPercentage = 0,
  confidenceLevel = 3,
  recent14DayMinutes = 0,
  remainingEstimatedMinutes = 0,
  upcomingCollisions = 0,
  missedSessionsCount = 0,
} = {}) {
  if (daysRemaining === null || daysRemaining < 0) {
    return {
      category: 'Safe',
      tone: 'neutral',
      riskScore: 0,
      requiredDailyHours: 0,
      currentDailyHours: 0,
      projectedCompletionPct: completionPercentage,
      explanation: 'Exam date has passed or is unscheduled.',
      drivers: [],
    };
  }

  const effectiveDays = Math.max(1, daysRemaining);
  const currentDailyHours = Number(
    (Math.max(0, recent14DayMinutes) / 60 / 14).toFixed(2)
  );
  const requiredTotalHours = Math.max(0, remainingEstimatedMinutes) / 60;
  const requiredDailyHours = Number((requiredTotalHours / effectiveDays).toFixed(2));

  let riskScore = 0;
  const drivers = [];

  // 1. Pace vs workload deficit (up to 45 pts)
  if (remainingEstimatedMinutes > 0) {
    if (currentDailyHours <= 0.05) {
      riskScore += effectiveDays <= 7 ? 45 : effectiveDays <= 14 ? 32 : 18;
      drivers.push('No recent study sessions logged for this subject');
    } else {
      const ratio = requiredDailyHours / currentDailyHours;
      if (ratio >= 2.2) {
        riskScore += 42;
        drivers.push(
          `Needs ${requiredDailyHours}h/day vs. your ${currentDailyHours}h/day pace`
        );
      } else if (ratio >= 1.4) {
        riskScore += 28;
        drivers.push(
          `Needs ${requiredDailyHours}h/day (above ${currentDailyHours}h/day pace)`
        );
      } else if (ratio >= 1.0) {
        riskScore += 14;
      }
    }
  }

  // 2. Remaining incomplete syllabus & urgency (up to 30 pts)
  const incompletePct = Math.max(0, 100 - completionPercentage);
  if (totalTopics === 0) {
    riskScore += effectiveDays <= 10 ? 28 : 15;
    drivers.push('No syllabus topics tracked yet');
  } else if (incompletePct > 0) {
    const urgencyMultiplier =
      daysRemaining <= 3 ? 0.34 : daysRemaining <= 7 ? 0.28 : daysRemaining <= 14 ? 0.2 : 0.12;
    riskScore += Math.min(30, Math.round(incompletePct * urgencyMultiplier));
    if (incompletePct >= 40) {
      drivers.push(`${incompletePct}% of syllabus still incomplete`);
    }
  }

  // 3. Confidence & revision vulnerability (up to 15 pts)
  const conf = Math.min(5, Math.max(1, Number(confidenceLevel || 3)));
  if (conf <= 2) {
    riskScore += 15;
    drivers.push(`Low subject confidence (${conf}/5)`);
  } else if (conf === 3) {
    riskScore += 6;
  }

  // 4. Exam collision & missed session friction (up to 15 pts)
  if (upcomingCollisions > 0) {
    riskScore += Math.min(10, upcomingCollisions * 5);
    drivers.push(
      `${upcomingCollisions} other exam${upcomingCollisions > 1 ? 's' : ''} within ±3 days`
    );
  }
  if (missedSessionsCount > 0) {
    riskScore += Math.min(8, missedSessionsCount * 4);
    drivers.push(`${missedSessionsCount} missed session${missedSessionsCount > 1 ? 's' : ''}`);
  }

  riskScore = Math.min(100, Math.max(0, Math.round(riskScore)));

  let category = 'Safe';
  let tone = 'success';
  if (riskScore >= 72) {
    category = 'Critical';
    tone = 'danger';
  } else if (riskScore >= 48) {
    category = 'At Risk';
    tone = 'warning';
  } else if (riskScore >= 24) {
    category = 'Moderate';
    tone = 'accent';
  }

  const projectedHoursBeforeExam = currentDailyHours * effectiveDays;
  const projectedRemainingCompletion =
    requiredTotalHours > 0
      ? Math.min(1, projectedHoursBeforeExam / requiredTotalHours)
      : 1;
  const projectedCompletionPct = Math.min(
    100,
    Math.round(completionPercentage + incompletePct * projectedRemainingCompletion)
  );

  const explanation =
    category === 'Safe'
      ? `${subjectName} is on pace to reach ${projectedCompletionPct}% completion before exam day.`
      : drivers.length > 0
        ? `${subjectName} is ${category.toLowerCase()} because ${drivers[0].charAt(0).toLowerCase() + drivers[0].slice(1)}${drivers[1] ? ` and ${drivers[1].charAt(0).toLowerCase() + drivers[1].slice(1)}` : ''}.`
        : `${subjectName} has ${pendingTopics} topic${pendingTopics === 1 ? '' : 's'} remaining across ${effectiveDays} day${effectiveDays === 1 ? '' : 's'}.`;

  return {
    category,
    tone,
    riskScore,
    requiredDailyHours,
    currentDailyHours,
    projectedCompletionPct,
    explanation,
    drivers: drivers.slice(0, 3),
  };
}

/**
 * Computes overall Academic Health Score (0 - 100) across mastery/syllabus,
 * upcoming exam readiness, study goal adherence, and task backlog hygiene.
 */
export function calculateAcademicHealth({
  subjects = [],
  upcomingExams = [],
  studyHoursThisWeek = 0,
  weeklyGoalHours = 18,
  currentStreak = 0,
  overdueTasksCount = 0,
} = {}) {
  const avgCompletion =
    subjects.length > 0
      ? subjects.reduce((sum, s) => sum + Number(s.completionPercentage || 0), 0) /
        subjects.length
      : 0;
  const syllabusPts = Math.round((avgCompletion / 100) * 30);

  const examReadinessBase =
    upcomingExams.length > 0
      ? upcomingExams.reduce(
          (sum, e) => sum + Number(e.readinessScore ?? e.completionPercentage ?? 50),
          0
        ) / upcomingExams.length
      : subjects.length > 0
        ? avgCompletion
        : 0;
  const readinessPts = Math.round((examReadinessBase / 100) * 25);

  const goalRatio =
    weeklyGoalHours > 0 ? Math.min(1, studyHoursThisWeek / weeklyGoalHours) : 0;
  const streakBonus = Math.min(7, Number(currentStreak || 0)) / 7;
  const consistencyPts = Math.round(goalRatio * 18 + streakBonus * 7);

  const avgConfidence =
    subjects.length > 0
      ? subjects.reduce((sum, s) => sum + Number(s.confidence_level || 3), 0) /
        subjects.length
      : 3;
  const backlogPenalty = Math.min(10, Number(overdueTasksCount || 0) * 3);
  const hygienePts = Math.max(
    0,
    Math.round(((avgConfidence - 1) / 4) * 20) - backlogPenalty
  );

  const score =
    subjects.length === 0 && studyHoursThisWeek === 0
      ? 0
      : Math.min(100, Math.max(0, syllabusPts + readinessPts + consistencyPts + hygienePts));

  let status = 'At Risk';
  let tone = 'danger';
  if (score >= 80) {
    status = 'Excellent';
    tone = 'success';
  } else if (score >= 60) {
    status = 'Good';
    tone = 'accent';
  } else if (score >= 40) {
    status = 'Needs Attention';
    tone = 'warning';
  }

  return {
    score,
    status,
    tone,
    breakdown: {
      syllabusPts,
      readinessPts,
      consistencyPts,
      hygienePts,
    },
  };
}
