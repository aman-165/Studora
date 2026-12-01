export function getGreeting(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  return 'Good Evening';
}

export function formatLongDate(date = new Date()) {
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function toLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseLocalDate(dateString) {
  if (!dateString) return null;
  const [year, month, day] = dateString.split('-').map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
}

export function getDaysRemaining(dateString) {
  const target = parseLocalDate(dateString);
  if (!target) return null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);

  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function formatCountdown(daysRemaining) {
  if (daysRemaining === null || daysRemaining === undefined) return 'No date';
  if (daysRemaining < 0) return 'Completed';
  if (daysRemaining === 0) return 'Today';
  if (daysRemaining === 1) return 'Tomorrow';
  return `${daysRemaining} days left`;
}

export function getLast7Days() {
  const days = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(today);
    d.setDate(today.getDate() - offset);
    days.push({
      dateStr: toLocalDateString(d),
      label: d.toLocaleDateString('en-US', { weekday: 'short' }),
      fullLabel: d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      }),
    });
  }

  return days;
}

export function getStartOfWeekDateString() {
  const now = new Date();
  const day = now.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(now.getDate() + diffToMonday);
  return toLocalDateString(monday);
}

/**
 * Calculates current and longest daily study streaks from YYYY-MM-DD strings.
 */
export function calculateStudyStreaks(dateStrings = []) {
  const uniqueDates = Array.from(new Set(dateStrings.filter(Boolean))).sort();
  if (uniqueDates.length === 0) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  const dayMillis = 24 * 60 * 60 * 1000;
  const timestamps = uniqueDates
    .map((str) => parseLocalDate(str)?.getTime())
    .filter((ts) => typeof ts === 'number');

  let longest = 1;
  let running = 1;
  for (let i = 1; i < timestamps.length; i += 1) {
    if (Math.round((timestamps[i] - timestamps[i - 1]) / dayMillis) === 1) {
      running += 1;
      if (running > longest) longest = running;
    } else {
      running = 1;
    }
  }

  const todayStr = toLocalDateString(new Date());
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = toLocalDateString(yesterday);

  const dateSet = new Set(uniqueDates);
  let current = 0;

  let cursor = dateSet.has(todayStr)
    ? parseLocalDate(todayStr)
    : dateSet.has(yesterdayStr)
      ? parseLocalDate(yesterdayStr)
      : null;

  while (cursor && dateSet.has(toLocalDateString(cursor))) {
    current += 1;
    const prevDay = new Date(cursor);
    prevDay.setDate(prevDay.getDate() - 1);
    cursor = prevDay;
  }

  return { currentStreak: current, longestStreak: longest };
}
