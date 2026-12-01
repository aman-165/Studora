/**
 * Syllabus Diff Engine — compares a newly extracted syllabus structure against
 * an existing subject's units/topics to produce a non-destructive change preview.
 *
 * Stage 5: Syllabus Update Management
 *
 * Outputs a structured diff with:
 *  - addedUnits / removedUnits / modifiedUnits
 *  - addedTopics / removedTopics / renamedTopics / modifiedTopics
 *
 * NEVER silently deletes user data. All removals are soft-flagged for user approval.
 */

function normalizeTitle(title) {
  return String(title || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function similarity(a, b) {
  const na = normalizeTitle(a);
  const nb = normalizeTitle(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;

  // Jaccard similarity on word sets
  const setA = new Set(na.split(' '));
  const setB = new Set(nb.split(' '));
  let intersection = 0;
  for (const word of setA) {
    if (setB.has(word)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union > 0 ? intersection / union : 0;
}

/**
 * Builds a structured diff between existing subject units/topics and a new draft.
 *
 * @param {Object} existingSubject — the current DB subject with `.units[].topics[]`
 * @param {Object} newDraft — the validated AI/local extraction output with `.units[].topics[]`
 * @returns {{ summary, addedUnits, removedUnits, modifiedUnits, topicChanges, hasChanges }}
 */
export function computeSyllabusDiff(existingSubject, newDraft) {
  const existingUnits = (existingSubject?.units || []).map((u) => ({
    ...u,
    _normTitle: normalizeTitle(u.title),
    topics: (u.topics || []).map((t) => ({
      ...t,
      _normTitle: normalizeTitle(t.title),
    })),
  }));

  const newUnits = (newDraft?.units || []).map((u) => ({
    ...u,
    _normTitle: normalizeTitle(u.title),
    topics: (u.topics || []).map((t) => ({
      ...t,
      _normTitle: normalizeTitle(t.title),
    })),
  }));

  const addedUnits = [];
  const removedUnits = [];
  const modifiedUnits = [];
  const topicChanges = [];

  // Match existing units to new units by title similarity or unit_number
  const matchedExistingIds = new Set();
  const matchedNewIdxs = new Set();

  for (let ni = 0; ni < newUnits.length; ni++) {
    const nu = newUnits[ni];
    let bestMatch = null;
    let bestScore = 0;

    for (const eu of existingUnits) {
      if (matchedExistingIds.has(eu.id)) continue;

      // Exact normalized title match
      if (eu._normTitle && eu._normTitle === nu._normTitle) {
        bestMatch = eu;
        bestScore = 1;
        break;
      }

      // Unit number match
      if (eu.unit_number && nu.unit_number && eu.unit_number === nu.unit_number) {
        const titleSim = similarity(eu.title, nu.title);
        if (titleSim > bestScore) {
          bestScore = titleSim;
          bestMatch = eu;
        }
      }

      // Title similarity fallback
      const sim = similarity(eu.title, nu.title);
      if (sim > 0.5 && sim > bestScore) {
        bestScore = sim;
        bestMatch = eu;
      }
    }

    if (bestMatch) {
      matchedExistingIds.add(bestMatch.id);
      matchedNewIdxs.add(ni);

      // Diff topics within matched unit
      const unitTopicChanges = diffTopicsWithinUnit(bestMatch, nu);
      if (unitTopicChanges.hasChanges) {
        modifiedUnits.push({
          existingUnit: bestMatch,
          newUnit: nu,
          titleChanged: normalizeTitle(bestMatch.title) !== normalizeTitle(nu.title),
          ...unitTopicChanges,
        });
      }

      topicChanges.push(...unitTopicChanges.added.map((t) => ({ ...t, changeType: 'added', unitTitle: nu.title })));
      topicChanges.push(...unitTopicChanges.removed.map((t) => ({ ...t, changeType: 'removed', unitTitle: bestMatch.title })));
      topicChanges.push(...unitTopicChanges.renamed.map((t) => ({ ...t, changeType: 'renamed', unitTitle: nu.title })));
      topicChanges.push(...unitTopicChanges.modified.map((t) => ({ ...t, changeType: 'modified', unitTitle: nu.title })));
    } else {
      matchedNewIdxs.add(ni);
      addedUnits.push(nu);
    }
  }

  // Unmatched existing units = potentially removed
  for (const eu of existingUnits) {
    if (!matchedExistingIds.has(eu.id)) {
      removedUnits.push(eu);
    }
  }

  const totalAdded =
    addedUnits.reduce((sum, u) => sum + (u.topics?.length || 0), 0) +
    topicChanges.filter((c) => c.changeType === 'added').length;
  const totalRemoved =
    removedUnits.reduce((sum, u) => sum + (u.topics?.length || 0), 0) +
    topicChanges.filter((c) => c.changeType === 'removed').length;
  const totalRenamed = topicChanges.filter((c) => c.changeType === 'renamed').length;
  const totalModified = topicChanges.filter((c) => c.changeType === 'modified').length;

  const hasChanges =
    addedUnits.length > 0 ||
    removedUnits.length > 0 ||
    modifiedUnits.length > 0 ||
    topicChanges.length > 0;

  return {
    hasChanges,
    summary: {
      addedUnits: addedUnits.length,
      removedUnits: removedUnits.length,
      modifiedUnits: modifiedUnits.length,
      addedTopics: totalAdded,
      removedTopics: totalRemoved,
      renamedTopics: totalRenamed,
      modifiedTopics: totalModified,
    },
    addedUnits,
    removedUnits,
    modifiedUnits,
    topicChanges,
  };
}

function diffTopicsWithinUnit(existingUnit, newUnit) {
  const existingTopics = existingUnit.topics || [];
  const newTopics = newUnit.topics || [];

  const added = [];
  const removed = [];
  const renamed = [];
  const modified = [];

  const matchedExistingIds = new Set();
  const matchedNewIdxs = new Set();

  // Pass 1: exact title matches
  for (let ni = 0; ni < newTopics.length; ni++) {
    const nt = newTopics[ni];
    for (const et of existingTopics) {
      if (matchedExistingIds.has(et.id)) continue;
      if (et._normTitle && et._normTitle === nt._normTitle) {
        matchedExistingIds.add(et.id);
        matchedNewIdxs.add(ni);

        // Check for metadata changes (difficulty, type, etc.)
        const changes = detectTopicMetadataChanges(et, nt);
        if (changes.length > 0) {
          modified.push({ existing: et, incoming: nt, changes });
        }
        break;
      }
    }
  }

  // Pass 2: fuzzy matches for renames
  for (let ni = 0; ni < newTopics.length; ni++) {
    if (matchedNewIdxs.has(ni)) continue;
    const nt = newTopics[ni];
    let bestMatch = null;
    let bestScore = 0;

    for (const et of existingTopics) {
      if (matchedExistingIds.has(et.id)) continue;
      const sim = similarity(et.title, nt.title);
      if (sim >= 0.55 && sim > bestScore) {
        bestScore = sim;
        bestMatch = et;
      }
    }

    if (bestMatch) {
      matchedExistingIds.add(bestMatch.id);
      matchedNewIdxs.add(ni);
      renamed.push({
        existing: bestMatch,
        incoming: nt,
        similarity: Math.round(bestScore * 100),
        changes: detectTopicMetadataChanges(bestMatch, nt),
      });
    }
  }

  // Unmatched new topics = added
  for (let ni = 0; ni < newTopics.length; ni++) {
    if (!matchedNewIdxs.has(ni)) {
      added.push({ incoming: newTopics[ni] });
    }
  }

  // Unmatched existing topics = possibly removed
  for (const et of existingTopics) {
    if (!matchedExistingIds.has(et.id)) {
      removed.push({
        existing: et,
        hasStudyHistory:
          et.status === 'Completed' ||
          et.status === 'In Progress' ||
          Boolean(et.completed_at) ||
          Boolean(et.last_revised_at),
      });
    }
  }

  return {
    added,
    removed,
    renamed,
    modified,
    hasChanges:
      added.length > 0 || removed.length > 0 || renamed.length > 0 || modified.length > 0,
  };
}

function detectTopicMetadataChanges(existing, incoming) {
  const changes = [];
  const fields = [
    { key: 'difficulty', label: 'Difficulty' },
    { key: 'topic_type', label: 'Topic Type' },
    { key: 'importance', label: 'Importance' },
    { key: 'estimated_minutes', label: 'Estimated Minutes', numericKey: 'estimated_duration' },
  ];

  for (const field of fields) {
    const existVal = String(existing[field.numericKey || field.key] || '').toLowerCase();
    const newVal = String(incoming[field.key] || '').toLowerCase();
    if (newVal && existVal && newVal !== existVal) {
      changes.push({
        field: field.label,
        from: existing[field.numericKey || field.key],
        to: incoming[field.key],
      });
    }
  }

  return changes;
}

/**
 * Returns a human-readable summary of the diff for display.
 */
export function formatDiffSummary(diff) {
  if (!diff?.hasChanges) return 'No structural changes detected between the existing and updated syllabus.';

  const parts = [];
  const s = diff.summary;

  if (s.addedUnits > 0) parts.push(`${s.addedUnits} new unit${s.addedUnits > 1 ? 's' : ''}`);
  if (s.removedUnits > 0) parts.push(`${s.removedUnits} unit${s.removedUnits > 1 ? 's' : ''} removed`);
  if (s.modifiedUnits > 0) parts.push(`${s.modifiedUnits} unit${s.modifiedUnits > 1 ? 's' : ''} modified`);
  if (s.addedTopics > 0) parts.push(`${s.addedTopics} topic${s.addedTopics > 1 ? 's' : ''} added`);
  if (s.removedTopics > 0) parts.push(`${s.removedTopics} topic${s.removedTopics > 1 ? 's' : ''} flagged for removal`);
  if (s.renamedTopics > 0) parts.push(`${s.renamedTopics} topic${s.renamedTopics > 1 ? 's' : ''} renamed`);
  if (s.modifiedTopics > 0) parts.push(`${s.modifiedTopics} topic${s.modifiedTopics > 1 ? 's' : ''} with metadata changes`);

  return parts.join(', ') + '.';
}
