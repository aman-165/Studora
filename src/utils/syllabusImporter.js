const VALID_DIFFICULTIES = ['Easy', 'Medium', 'Hard'];

function normalizeDifficulty(raw) {
  if (!raw) return 'Medium';
  const match = VALID_DIFFICULTIES.find(
    (d) => d.toLowerCase() === String(raw).trim().toLowerCase()
  );
  return match || 'Medium';
}

function normalizeDuration(raw) {
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return 30;
  return Math.max(5, Math.min(360, Math.round(num)));
}

function parseCsvLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

/**
 * Parses either structured text/markdown outlines or CSV rows into units and topics.
 *
 * Supported outline syntax:
 *   Unit 1: Operating Systems Intro
 *   - Process States | Easy | 25
 *   - Threads & Concurrency (Hard, 45m)
 *
 * Supported CSV columns:
 *   Unit, Topic, Difficulty, Duration
 */
export function parseBulkSyllabusInput(rawInput = '', { startingUnitNumber = 1 } = {}) {
  const raw = String(rawInput || '').trim();
  if (!raw) {
    return { units: [], totalTopics: 0, errors: ['Paste syllabus outline or CSV rows to import.'] };
  }

  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // Detect CSV mode when header or >=2 comma-separated lines exist without "Unit X:" headings
  const firstCols = parseCsvLine(lines[0]).map((c) => c.toLowerCase());
  const looksLikeCsvHeader =
    firstCols.length >= 2 &&
    (firstCols[0].includes('unit') || firstCols[0].includes('topic'));
  const looksLikeCsvBody =
    lines[0].includes(',') && !/^unit\s+\d+\s*:/i.test(lines[0]);

  const unitMap = new Map();
  let unitCounter = Math.max(1, Number(startingUnitNumber) || 1);

  const ensureUnit = (title, explicitNum = null) => {
    const cleanTitle = (title || `Unit ${unitCounter}`).trim();
    const key = cleanTitle.toLowerCase();
    if (!unitMap.has(key)) {
      const assignedNum =
        explicitNum && Number.isFinite(explicitNum) && explicitNum >= 1
          ? Math.round(explicitNum)
          : unitCounter++;
      if (explicitNum && explicitNum >= unitCounter) {
        unitCounter = explicitNum + 1;
      }
      unitMap.set(key, {
        unit_number: assignedNum,
        title: cleanTitle.slice(0, 160),
        topics: [],
      });
    }
    return unitMap.get(key);
  };

  if (looksLikeCsvHeader || looksLikeCsvBody) {
    const dataLines = looksLikeCsvHeader ? lines.slice(1) : lines;
    const topicOnlyMode =
      looksLikeCsvHeader && firstCols[0].includes('topic') && !firstCols[1]?.includes('topic');

    for (const line of dataLines) {
      const cols = parseCsvLine(line);
      if (topicOnlyMode) {
        const topicTitle = cols[0];
        if (!topicTitle) continue;
        const unit = ensureUnit('Imported Unit', unitCounter);
        unit.topics.push({
          title: topicTitle.slice(0, 180),
          difficulty: normalizeDifficulty(cols[1]),
          estimated_duration: normalizeDuration(cols[2]),
          status: 'Not Started',
        });
      } else {
        const unitLabel = cols[0] || `Unit ${unitCounter}`;
        const topicTitle = cols[1];
        if (!topicTitle) continue;
        const unitMatch = unitLabel.match(/^unit\s*(\d+)\s*[:\-–]?\s*(.*)$/i);
        const unitNum = unitMatch ? Number(unitMatch[1]) : null;
        const unitTitle = unitMatch
          ? unitMatch[2]?.trim() || `Unit ${unitMatch[1]}`
          : unitLabel;
        const unit = ensureUnit(unitTitle, unitNum);
        unit.topics.push({
          title: topicTitle.slice(0, 180),
          difficulty: normalizeDifficulty(cols[2]),
          estimated_duration: normalizeDuration(cols[3]),
          status: 'Not Started',
        });
      }
    }
  } else {
    let currentUnit = null;

    for (const line of lines) {
      const unitHeading = line.match(/^(?:#+\s*)?unit\s*(\d+)?\s*[:\-–]\s*(.+)$/i);
      const mdHeading = line.match(/^#{1,3}\s+(.+)$/);

      if (unitHeading) {
        const num = unitHeading[1] ? Number(unitHeading[1]) : null;
        currentUnit = ensureUnit(unitHeading[2], num);
        continue;
      }
      if (mdHeading) {
        currentUnit = ensureUnit(mdHeading[1], null);
        continue;
      }

      if (!currentUnit) {
        currentUnit = ensureUnit(`Unit ${unitCounter}`, unitCounter);
      }

      // Clean leading bullet/number prefixes ("- ", "* ", "1. ")
      const cleaned = line.replace(/^(?:[-*•]+|\d+[.)])\s+/, '').trim();
      if (!cleaned) continue;

      // Support optional pipe-separated metadata: "Topic Name | Hard | 45"
      const parts = cleaned.split('|').map((p) => p.trim());
      currentUnit.topics.push({
        title: parts[0].slice(0, 180),
        difficulty: normalizeDifficulty(parts[1]),
        estimated_duration: normalizeDuration(parts[2]),
        status: 'Not Started',
      });
    }
  }

  const units = Array.from(unitMap.values()).filter((u) => u.topics.length > 0);
  const totalTopics = units.reduce((sum, u) => sum + u.topics.length, 0);

  return {
    units,
    totalTopics,
    errors: totalTopics === 0 ? ['No valid topics were found in your input.'] : [],
  };
}
