import { describe, expect, it } from 'vitest';
import { toUserFriendlyError } from '../errorHandler';

describe('errorHandler', () => {
  it('maps Postgres/PostgREST error codes to user-safe messages', () => {
    expect(toUserFriendlyError({ code: '42703', message: 'column "revision_stage" does not exist' }).message).toContain(
      'latest database update'
    );
    expect(toUserFriendlyError({ code: '23505', message: 'duplicate key' }).message).toBe(
      'An item with these details already exists.'
    );
    expect(toUserFriendlyError({ code: 'P0001', message: 'trigger rejected ownership' }).message).toContain(
      'does not belong to your account'
    );
  });

  it('sanitizes internal SQL syntax/constraint details while keeping app errors', () => {
    const internal = toUserFriendlyError(
      { message: 'new row violates check constraint "chk_tasks_duration_positive"' },
      'Save failed.'
    );
    expect(internal.message).toBe('Save failed.');

    const network = toUserFriendlyError(new TypeError('Failed to fetch'));
    expect(network.message).toContain('Unable to connect right now');

    const validation = toUserFriendlyError(new Error('Subject name is required.'));
    expect(validation.message).toBe('Subject name is required.');
  });
});
