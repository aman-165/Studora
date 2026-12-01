const POSTGRES_CODE_MESSAGES = {
  '23505': 'An item with these details already exists.',
  '23503': 'A linked subject, unit, or topic could not be found.',
  '23514': 'One or more values fall outside allowed limits.',
  '42501': 'You do not have permission to perform this action.',
  PGRST301: 'Your session expired. Please sign in again.',
  PGRST116: 'This record could not be found or was already removed.',
  P0001: 'Selected subject or topic does not belong to your account.',
};

/**
 * Converts low-level Supabase, Postgres, Auth, or network errors
 * into safe, user-friendly Error instances without exposing SQL details.
 */
export function toUserFriendlyError(
  error,
  fallbackMessage = 'Something went wrong. Please try again.'
) {
  if (!error) return new Error(fallbackMessage);

  const rawMessage = String(error.message || error.error_description || '').trim();
  const code = String(error.code || '').trim();

  if (code === '42703' || code === 'PGRST204') {
    const wrapped = new Error(
      'This feature requires the latest database update. Run ALL_IN_ONE_SETUP.sql in your Supabase SQL Editor.'
    );
    wrapped.cause = error;
    return wrapped;
  }

  if (code === '42P01' || code === 'PGRST205') {
    const wrapped = new Error(
      'Required database table is missing. Run ALL_IN_ONE_SETUP.sql in your Supabase SQL Editor.'
    );
    wrapped.cause = error;
    return wrapped;
  }

  if (code && POSTGRES_CODE_MESSAGES[code]) {
    const wrapped = new Error(POSTGRES_CODE_MESSAGES[code]);
    wrapped.cause = error;
    return wrapped;
  }

  const lower = rawMessage.toLowerCase();

  if (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('network request failed') ||
    lower.includes('load failed')
  ) {
    const wrapped = new Error(
      'Unable to connect right now. Check your internet connection and try again.'
    );
    wrapped.cause = error;
    return wrapped;
  }

  if (lower.includes('invalid login credentials')) {
    return new Error('Incorrect email or password.');
  }
  if (lower.includes('user already registered')) {
    return new Error('An account with this email already exists.');
  }
  if (lower.includes('email not confirmed')) {
    return new Error('Please confirm your email address before signing in.');
  }
  if (lower.includes('jwt expired') || lower.includes('refresh_token_not_found')) {
    return new Error('Your session expired. Please sign in again.');
  }
  if (
    lower.includes('violates row-level security') ||
    lower.includes('permission denied')
  ) {
    return new Error('You do not have permission to access this resource.');
  }

  // Strip potentially sensitive SQL/constraint leaks while keeping explicit app validation messages
  const looksLikeInternalSql =
    /\b(violates check constraint|pg_|schema|trigger|sql|syntax error|relation "|column ")\b/i.test(
      rawMessage
    );

  if (looksLikeInternalSql || !rawMessage) {
    const wrapped = new Error(fallbackMessage);
    wrapped.cause = error;
    return wrapped;
  }

  if (error instanceof Error) return error;
  return new Error(rawMessage);
}

/**
 * Throws a sanitized user-facing Error for service failures.
 */
export function throwServiceError(error, fallbackMessage) {
  throw toUserFriendlyError(error, fallbackMessage);
}
