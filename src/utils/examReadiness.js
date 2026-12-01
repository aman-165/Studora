/**
 * Transparent, deterministic Exam Readiness Score calculator (0 - 100).
 * Weights:
 *   - Syllabus Completion:  45 pts
 *   - Revision Cleanliness: 20 pts
 *   - Student Confidence:   15 pts
 *   - Practice & Momentum:  20 pts (10 pts practice/mock tasks + 10 pts study hours)
 */
export function calculateExamReadiness({
  totalTopics = 0,
  completedTopics = 0,
  revisionTopics = 0,
  confidenceLevel = 3,
  units = [],
  completedPracticeTasks = 0,
  studyHours = 0,
  daysRemaining = null,
  quizAccuracyPct = null,
} = {}) {
  const completionPct =
    totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

  // 1. Syllabus Completion (0 - 45)
  const syllabusPts = Math.round((completionPct / 100) * 45);

  // 2. Revision Cleanliness (0 - 20)
  const revisionPts =
    totalTopics > 0
      ? Math.max(
          0,
          20 - Math.round((revisionTopics / Math.max(1, totalTopics)) * 30)
        )
      : 0;

  // 3. Student Confidence 1..5 (0 - 15)
  const clampedConfidence = Math.min(5, Math.max(1, Number(confidenceLevel || 3)));
  const confidencePts = Math.round(((clampedConfidence - 1) / 4) * 15);

  // 4. Practice / Mock Prep + Quiz Accuracy + Study Hours (0 - 20)
  const taskPracticePts = Math.min(10, Number(completedPracticeTasks || 0) * 5);
  const quizPts =
    quizAccuracyPct !== null && quizAccuracyPct !== undefined
      ? Math.round((Math.min(100, Math.max(0, Number(quizAccuracyPct))) / 100) * 10)
      : null;
  const practicePts =
    quizPts !== null ? Math.round((taskPracticePts + quizPts) / 2) : taskPracticePts;
  const hoursPts = Math.min(10, Math.round((Number(studyHours || 0) / 6) * 10));
  const momentumPts = practicePts + hoursPts;

  const readinessScore = Math.min(
    100,
    Math.max(0, syllabusPts + revisionPts + confidencePts + momentumPts)
  );

  let statusLabel = 'At Risk';
  let statusTone = 'danger';
  if (readinessScore >= 80) {
    statusLabel = 'Exam Ready';
    statusTone = 'success';
  } else if (readinessScore >= 60) {
    statusLabel = 'On Track';
    statusTone = 'accent';
  } else if (readinessScore >= 40) {
    statusLabel = 'Needs Improvement';
    statusTone = 'warning';
  }

  // Identify concrete weaknesses
  const weaknesses = [];
  if (totalTopics === 0) {
    weaknesses.push('No syllabus topics tracked yet');
  } else {
    const sortedUnits = [...units].sort(
      (a, b) => (a.unit_number || 0) - (b.unit_number || 0)
    );
    const incompleteUnits = sortedUnits.filter((u) =>
      (u.topics || []).some((t) => t.status !== 'Completed')
    );

    for (const unit of incompleteUnits.slice(0, 2)) {
      const leftCount = (unit.topics || []).filter(
        (t) => t.status !== 'Completed'
      ).length;
      weaknesses.push(
        `Unit ${unit.unit_number} incomplete (${leftCount} topic${
          leftCount === 1 ? '' : 's'
        } left)`
      );
    }
  }

  if (revisionTopics > 0) {
    weaknesses.push(
      `${revisionTopics} topic${revisionTopics === 1 ? '' : 's'} need revision`
    );
  }

  if (clampedConfidence <= 2) {
    weaknesses.push(`Low subject confidence (${clampedConfidence}/5)`);
  }

  if (
    quizAccuracyPct !== null &&
    quizAccuracyPct !== undefined &&
    Number(quizAccuracyPct) < 60
  ) {
    weaknesses.push(`Low quiz accuracy (${Math.round(Number(quizAccuracyPct))}%) — practice recall`);
  }

  if (
    completedPracticeTasks === 0 &&
    quizPts === null &&
    (daysRemaining === null || daysRemaining <= 14)
  ) {
    weaknesses.push('No practice questions or mock tests completed yet');
  }

  // Actionable recommendation
  let recommendedAction = 'Maintain light review and timed mock practice.';
  if (totalTopics === 0) {
    recommendedAction =
      'Add syllabus units and topics so readiness reflects your real progress.';
  } else if (weaknesses.length > 0) {
    const firstIncomplete = [...units]
      .sort((a, b) => (a.unit_number || 0) - (b.unit_number || 0))
      .find((u) => (u.topics || []).some((t) => t.status !== 'Completed'));

    if (firstIncomplete && revisionTopics > 0) {
      recommendedAction = `Complete Unit ${firstIncomplete.unit_number} and revise ${revisionTopics} weak topic${
        revisionTopics === 1 ? '' : 's'
      }.`;
    } else if (firstIncomplete) {
      recommendedAction = `Complete remaining topics in Unit ${firstIncomplete.unit_number} and schedule a practice set.`;
    } else if (revisionTopics > 0) {
      recommendedAction = `Clear your ${revisionTopics} revision-flagged topic${
        revisionTopics === 1 ? '' : 's'
      } before exam day.`;
    } else if (completedPracticeTasks === 0) {
      recommendedAction =
        'Complete at least one mock test or practice question set.';
    }
  }

  return {
    readinessScore,
    statusLabel,
    statusTone,
    weaknesses: weaknesses.slice(0, 3),
    recommendedAction,
    breakdown: {
      syllabusPts,
      revisionPts,
      confidencePts,
      momentumPts,
    },
  };
}
