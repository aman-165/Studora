/**
 * Time-overlap conflict detection for scheduled study planner sessions.
 * Stage 8: Smart Study Planner conflict detection.
 */

function parseMinutesFromHHMM(timeStr = '') {
  const match = String(timeStr || '').match(/^(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return null;
  }
  return h * 60 + m;
}

/**
 * Returns overlapping existing sessions on the same `session_date` for a candidate block.
 */
export function detectSessionTimeConflicts(existingSessions = [], candidate = {}) {
  if (!candidate?.session_date || !candidate?.start_time) return [];

  const startMin = parseMinutesFromHHMM(candidate.start_time);
  if (startMin === null) return [];
  const endMin = startMin + Math.max(5, Number(candidate.duration || 45));

  const conflicts = [];
  for (const s of existingSessions) {
    if (!s || s.id === candidate.id) continue;
    if (s.session_date !== candidate.session_date) continue;
    if (s.status === 'Missed' || s.status === 'Rescheduled') continue;

    const sStart = parseMinutesFromHHMM(s.start_time);
    if (sStart === null) continue;
    const sEnd = sStart + Math.max(5, Number(s.duration || 45));

    if (startMin < sEnd && endMin > sStart) {
      conflicts.push(s);
    }
  }

  return conflicts;
}
