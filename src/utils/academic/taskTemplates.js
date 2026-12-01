const TEMPLATES_BY_TYPE = {
  Theory: [
    {
      phase: 'Learn',
      titlePrefix: 'Learn & Understand',
      task_type: 'Study Topic',
      durationRatio: 0.65,
      defaultSelected: true,
      description: 'Read core concepts and map definitions & relationships.',
    },
    {
      phase: 'Make notes',
      titlePrefix: 'Make concise notes',
      task_type: 'Study Topic',
      durationRatio: 0.4,
      defaultSelected: false,
      description: 'Condense key points into exam-ready short notes.',
    },
    {
      phase: 'Recall',
      titlePrefix: 'Active recall check',
      task_type: 'Practice Questions',
      durationRatio: 0.35,
      defaultSelected: true,
      description: 'Explain concepts from memory without looking at notes.',
    },
    {
      phase: 'Revise',
      titlePrefix: 'Scheduled revision',
      task_type: 'Revision',
      durationRatio: 0.35,
      defaultSelected: true,
      description: 'Quick spaced review to reinforce retention.',
    },
  ],
  Numerical: [
    {
      phase: 'Understand formulas',
      titlePrefix: 'Master formulas & derivations',
      task_type: 'Study Topic',
      durationRatio: 0.45,
      defaultSelected: true,
      description: 'Break down equations, units, and boundary assumptions.',
    },
    {
      phase: 'Solve problems',
      titlePrefix: 'Solve worked & numerical problems',
      task_type: 'Practice Questions',
      durationRatio: 0.7,
      defaultSelected: true,
      description: 'Work through step-by-step numerical variations.',
    },
    {
      phase: 'Practice',
      titlePrefix: 'Timed problem drill',
      task_type: 'Mock Test',
      durationRatio: 0.45,
      defaultSelected: false,
      description: 'Solve unseen numerical problems under time pressure.',
    },
    {
      phase: 'Revise',
      titlePrefix: 'Formula & mistake revision',
      task_type: 'Revision',
      durationRatio: 0.3,
      defaultSelected: true,
      description: 'Review tricky edge cases and common calculation errors.',
    },
  ],
  Programming: [
    {
      phase: 'Understand concepts',
      titlePrefix: 'Understand algorithm & code flow',
      task_type: 'Study Topic',
      durationRatio: 0.45,
      defaultSelected: true,
      description: 'Trace logic, time/space complexity, and edge cases.',
    },
    {
      phase: 'Implement',
      titlePrefix: 'Implement & trace code',
      task_type: 'Assignment',
      durationRatio: 0.7,
      defaultSelected: true,
      description: 'Write clean working code and verify sample inputs.',
    },
    {
      phase: 'Debug',
      titlePrefix: 'Debug edge cases & practice',
      task_type: 'Practice Questions',
      durationRatio: 0.45,
      defaultSelected: true,
      description: 'Test boundary inputs, fix bugs, and explain outputs.',
    },
  ],
  Practical: [
    {
      phase: 'Understand procedure',
      titlePrefix: 'Review lab procedure & theory',
      task_type: 'Study Topic',
      durationRatio: 0.4,
      defaultSelected: true,
      description: 'Understand apparatus, prerequisites, and expected output.',
    },
    {
      phase: 'Perform practical',
      titlePrefix: 'Execute practical & record observations',
      task_type: 'Assignment',
      durationRatio: 0.75,
      defaultSelected: true,
      description: 'Complete hands-on steps and document observations clearly.',
    },
    {
      phase: 'Practice',
      titlePrefix: 'Viva & practical Q&A prep',
      task_type: 'Revision',
      durationRatio: 0.35,
      defaultSelected: true,
      description: 'Prepare viva questions and result interpretation.',
    },
  ],
};

function clampDuration(minutes) {
  return Math.max(10, Math.min(180, Math.round(Number(minutes || 25) / 5) * 5));
}

function mapDifficultyToPriority(difficulty = 'Medium', topicImportance = 'Core') {
  if (difficulty === 'Hard' || topicImportance === 'High Yield') return 'High';
  if (difficulty === 'Easy' && topicImportance === 'Supporting') return 'Low';
  return 'Medium';
}

/**
 * Generates editable study task suggestions for parent topics ONLY
 * (never generates noisy tasks per tiny subtopic).
 */
export function buildSuggestedTasksForTopics(
  topics = [],
  { subjectId = null, dueDate = null, includeOptionalPhases = false } = {}
) {
  const suggestions = [];

  for (const topic of topics) {
    if (!topic?.title || topic.parent_topic_id) continue;

    const topicType = TEMPLATES_BY_TYPE[topic.topic_type] ? topic.topic_type : 'Theory';
    const templates = TEMPLATES_BY_TYPE[topicType];
    const baseMinutes = Number(topic.estimated_duration || 35);
    const priority = mapDifficultyToPriority(topic.difficulty, topic.importance);

    for (const tpl of templates) {
      if (!includeOptionalPhases && !tpl.defaultSelected) continue;

      suggestions.push({
        tempId: `gen-${topic.id || topic.title}-${tpl.phase.replace(/\s+/g, '-')}`,
        subject_id: subjectId || null,
        topic_id: topic.id || null,
        topicTitle: topic.title,
        topicType,
        phase: tpl.phase,
        title: `${tpl.titlePrefix}: ${topic.title}`.slice(0, 180),
        description: tpl.description,
        task_type: tpl.task_type,
        priority,
        due_date: dueDate || null,
        estimated_duration: clampDuration(baseMinutes * tpl.durationRatio),
        selected: tpl.defaultSelected,
      });
    }
  }

  return suggestions;
}
