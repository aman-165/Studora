/**
 * Theme preference management ('light' | 'dark' | 'system') for Calm Academic Intelligence.
 */

const THEME_STORAGE_KEY = 'exam-tracker-theme';

export function getThemePreference() {
  if (typeof window === 'undefined' || !window.localStorage) return 'light';
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
    return 'light';
  } catch {
    return 'light';
  }
}

export function resolveEffectiveTheme(pref = getThemePreference()) {
  if (pref === 'dark') return 'dark';
  if (pref === 'system' && typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

export function applyTheme(pref = getThemePreference()) {
  if (typeof document === 'undefined') return 'light';
  const effective = resolveEffectiveTheme(pref);
  document.documentElement.setAttribute('data-theme', effective);
  document.documentElement.style.colorScheme = effective;
  return effective;
}

export function saveThemePreference(pref) {
  const valid = pref === 'dark' || pref === 'system' ? pref : 'light';
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, valid);
    } catch {
      // Ignore storage quota issues
    }
  }
  return applyTheme(valid);
}
