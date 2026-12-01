import { getDaysRemaining } from "@/utils/dateUtils";

const DIFFICULTY_WEIGHT = {
  Hard: 14,
  Medium: 8,
  Easy: 3,
};

/**
 * Picks specific units to study and revise so recommendations name real units.
 */
function buildUnitRecommendation({
  units = [],
  totalTopics = 0,
  pendingTopics = 0,
  revisionTopics = 0,
  daysRemaining = null,
}) {
  if (totalTopics === 0) {
    return "Add syllabus units and topics to generate a step-by-step study plan.";
  }

  const sortedUnits = [...units].sort(
    (a, b) => (a.unit_number || 0) - (b.unit_number || 0),
  );

  const studyUnit = sortedUnits.find((u) =>
    (u.topics || []).some(
      (t) => t.status === "Not Started" || t.status === "In Progress",
    ),
  );

  const reviseUnit =
    sortedUnits.find((u) =>
      (u.topics || []).some((t) => t.status === "Needs Revision"),
    ) ||
    sortedUnits.find(
      (u) =>
        u.id !== studyUnit?.id &&
        (u.topics || []).some((t) => t.status === "Completed"),
    );

  if (studyUnit && reviseUnit) {
    return `Study Unit ${studyUnit.unit_number} today and revise Unit ${reviseUnit.unit_number} tomorrow.`;
  }

  if (studyUnit) {
    return daysRemaining !== null && daysRemaining <= 7
      ? `Focus on completing Unit ${studyUnit.unit_number} (${studyUnit.title}) today.`
      : `Continue working through Unit ${studyUnit.unit_number} (${studyUnit.title}).`;
  }

  if (reviseUnit && revisionTopics > 0) {
    return `Revise Unit ${reviseUnit.unit_number} (${revisionTopics} flagged topic${
      revisionTopics > 1 ? "s" : ""
    }) tomorrow.`;
  }

  if (pendingTopics === 0) {
    return "Syllabus complete — run timed mock papers or light revision.";
  }

  return "Maintain steady daily revision blocks.";
}

/**
 * Transparent, deterministic 6-factor subject priority calculator.
 * Considers:
 * 1. Days remaining until exam
 * 2. Syllabus completion %
 * 3. Subject difficulty
 * 4. Student confidence (1-5)
 * 5. Remaining topics count
 * 6. Available study time vs estimated remaining minutes
 */
export function evaluateSubjectPriority(subject, metrics = {}) {
  const completion = Number(metrics.completionPercentage ?? 0);
  const incompletePct = Math.max(0, 100 - completion);
  const remainingTopics = Number(metrics.pendingTopics ?? 0);
  const totalTopics = Number(metrics.totalTopics ?? 0);
  const revisionTopics = Number(metrics.revisionTopics ?? 0);
  const units = metrics.units || subject?.units || [];
  const remainingMinutes = Number(metrics.remainingEstimatedMinutes ?? 0);
  const dailyAvailableHours = Number(metrics.dailyAvailableHours ?? 2.5);

  const daysRemaining =
    metrics.daysRemaining !== undefined
      ? metrics.daysRemaining
      : getDaysRemaining(subject?.exam_date);

  // 1. Exam proximity (up to 40 pts)
  let examProximityScore = 4;
  if (daysRemaining !== null && daysRemaining >= 0) {
    if (daysRemaining <= 3) examProximityScore = 40;
    else if (daysRemaining <= 7) examProximityScore = 32;
    else if (daysRemaining <= 14) examProximityScore = 22;
    else if (daysRemaining <= 30) examProximityScore = 11;
    else examProximityScore = 4;
  }

  // 2. Incomplete syllabus gap (up to 26 pts)
  const syllabusGapScore = Math.round((incompletePct / 100) * 26);

  // 3. Difficulty (up to 14 pts)
  const difficultyScore = DIFFICULTY_WEIGHT[subject?.difficulty] ?? 8;

  // 4. Low confidence penalty (up to 12 pts)
  const confidence = Number(subject?.confidence_level ?? 3);
  const confidenceScore = Math.max(0, (5 - confidence) * 3);

  // 5. Remaining topic volume (up to 6 pts)
  const topicVolumeScore =
    remainingTopics > 0 ? Math.min(6, Math.ceil(remainingTopics / 2)) : 0;

  // 6. Time crunch vs available study time (up to 12 pts)
  let timeCrunchScore = 0;
  let requiredDailyHours = 0;
  if (remainingMinutes > 0 && daysRemaining !== null && daysRemaining >= 0) {
    requiredDailyHours = Number(
      (remainingMinutes / 60 / Math.max(1, daysRemaining)).toFixed(1),
    );
    const ratio = requiredDailyHours / Math.max(0.5, dailyAvailableHours);
    if (ratio >= 1.2) timeCrunchScore = 12;
    else if (ratio >= 0.8) timeCrunchScore = 8;
    else if (ratio >= 0.45) timeCrunchScore = 4;
  }

  const score = Math.min(
    100,
    examProximityScore +
      syllabusGapScore +
      difficultyScore +
      confidenceScore +
      topicVolumeScore +
      timeCrunchScore,
  );

  let level = "Low";
  if (
    score >= 68 ||
    (daysRemaining !== null &&
      daysRemaining >= 0 &&
      daysRemaining <= 5 &&
      incompletePct >= 40)
  ) {
    level = "Critical";
  } else if (score >= 48) {
    level = "High";
  } else if (score >= 28) {
    level = "Medium";
  }

  const headline = `${level.toUpperCase()} PRIORITY`;

  const reasonParts = [];
  if (daysRemaining !== null && daysRemaining >= 0) {
    reasonParts.push(
      daysRemaining === 0
        ? "Exam is today"
        : daysRemaining === 1
          ? "Exam is tomorrow"
          : `Exam in ${daysRemaining} days`,
    );
  }
  if (totalTopics > 0) {
    reasonParts.push(`${incompletePct}% incomplete`);
  } else {
    reasonParts.push("No syllabus topics added");
  }
  if (requiredDailyHours > 0) {
    reasonParts.push(`~${requiredDailyHours}h/day needed`);
  }

  const subjectLabel = subject?.name || "This subject";
  const warningMessage =
    daysRemaining !== null && daysRemaining >= 0 && totalTopics > 0
      ? `Your ${subjectLabel} exam is ${
          daysRemaining === 0
            ? "today"
            : daysRemaining === 1
              ? "tomorrow"
              : `in ${daysRemaining} days`
        } and ${incompletePct}% of your syllabus is incomplete.`
      : totalTopics === 0
        ? `${subjectLabel} has no syllabus topics tracked yet.`
        : `${subjectLabel} has ${incompletePct}% of its syllabus remaining.`;

  const recommendation = buildUnitRecommendation({
    units,
    totalTopics,
    pendingTopics: remainingTopics,
    revisionTopics,
    daysRemaining,
  });

  return {
    level,
    headline,
    score,
    daysRemaining,
    requiredDailyHours,
    reason: reasonParts.join(" · "),
    warningMessage,
    recommendation,
    breakdown: {
      examProximityScore,
      syllabusGapScore,
      difficultyScore,
      confidenceScore,
      topicVolumeScore,
      timeCrunchScore,
    },
  };
}

export function getPriorityBadgeVariant(level) {
  switch (level) {
    case "Critical":
      return "danger";
    case "High":
      return "warning";
    case "Medium":
      return "accent";
    default:
      return "neutral";
  }
}

/**
 * Centralized topic-level priority calculator used across recommendations,
 * smart study planning, and syllabus prioritization views.
 */
export function evaluateTopicPriority(
  topic,
  {
    subjectConfidence = 3,
    subjectCompletionPct = 0,
    daysRemaining = null,
    examName = null,
    revisionDue = false,
    openTaskWeight = 0,
    incompleteTopicTitlesSet = null,
  } = {}
) {
  const reasons = [];

  // 1. Exam proximity (up to 35 pts)
  let examScore = 4;
  if (daysRemaining !== null && daysRemaining >= 0) {
    if (daysRemaining <= 2) examScore = 35;
    else if (daysRemaining <= 5) examScore = 30;
    else if (daysRemaining <= 10) examScore = 22;
    else if (daysRemaining <= 21) examScore = 14;
    else examScore = 6;

    reasons.push(
      daysRemaining === 0
        ? `${examName || "Subject"} exam is today`
        : daysRemaining === 1
          ? `${examName || "Subject"} exam is tomorrow`
          : `Upcoming exam in ${daysRemaining} days`,
    );
  }

  // 2. Completion / Spaced Revision state (up to 26 pts)
  let statusScore = 12;
  if (revisionDue) {
    statusScore = 26;
    reasons.push("Spaced revision is due today");
  } else if (topic?.status === "Needs Revision") {
    statusScore = 24;
    reasons.push("Flagged as Needs Revision");
  } else if (topic?.status === "In Progress") {
    statusScore = 19;
    reasons.push("In progress — resume to finish");
  } else if (topic?.status === "Completed") {
    statusScore = 0;
  } else {
    reasons.push("Not started yet");
  }

  // 3. Topic importance + difficulty (up to 22 pts)
  const importanceBoost =
    topic?.importance === "High Yield"
      ? 12
      : topic?.importance === "Supporting"
        ? 2
        : 6;
  if (topic?.importance === "High Yield") {
    reasons.push("Marked High Yield syllabus topic");
  }

  const diffScore =
    topic?.difficulty === "Hard"
      ? 10
      : topic?.difficulty === "Easy"
        ? 3
        : 6;
  if (topic?.difficulty === "Hard") {
    reasons.push("Hard difficulty requires extra focus");
  }

  // 4. Confidence & active recall weakness (up to 16 pts)
  const confidence = Number(topic?.confidence_rating ?? subjectConfidence ?? 3);
  let weaknessScore = Math.max(0, (5 - confidence) * 3);
  if (confidence <= 2) {
    reasons.push(`Low confidence (${confidence}/5)`);
  }
  if (
    topic?.recall_accuracy !== null &&
    topic?.recall_accuracy !== undefined &&
    Number(topic.recall_accuracy) < 60
  ) {
    weaknessScore += 6;
    reasons.push(`Recall accuracy at ${topic.recall_accuracy}% needs practice`);
  }

  // 5. Open tasks, syllabus lag, and prerequisite check (up to 15 pts)
  let contextScore = 0;
  if (openTaskWeight > 0) {
    contextScore += openTaskWeight >= 2 ? 10 : 5;
    reasons.push("Linked to an active or due study task");
  }
  if (subjectCompletionPct < 50) {
    contextScore += 4;
  }

  if (
    Array.isArray(topic?.prerequisites) &&
    topic.prerequisites.length > 0 &&
    incompleteTopicTitlesSet instanceof Set
  ) {
    const missingPrereqs = topic.prerequisites.filter((p) =>
      incompleteTopicTitlesSet.has(String(p).trim().toLowerCase()),
    );
    if (missingPrereqs.length > 0) {
      contextScore -= 5;
      reasons.push(`Prerequisite "${missingPrereqs[0]}" is still pending`);
    }
  }

  const score = Math.max(
    0,
    Math.min(
      100,
      examScore +
        statusScore +
        importanceBoost +
        diffScore +
        weaknessScore +
        contextScore,
    ),
  );

  let level = "Low";
  if (score >= 70) level = "Critical";
  else if (score >= 48) level = "High";
  else if (score >= 28) level = "Medium";

  return {
    score,
    level,
    reasons,
    primaryReason: reasons[0] || "Balanced semester progress",
  };
}
