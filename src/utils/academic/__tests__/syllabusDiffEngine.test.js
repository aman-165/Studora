import { describe, expect, it } from 'vitest';
import { computeSyllabusDiff, formatDiffSummary } from '../syllabusDiffEngine';

describe('syllabusDiffEngine', () => {
  it('detects added, removed, renamed, and modified topics', () => {
    const existing = {
      units: [
        {
          id: 'u1',
          title: 'Unit 1: Operating Systems',
          unit_number: 1,
          topics: [
            { id: 't1', title: 'Process Scheduling', status: 'Completed', completed_at: '2026-11-01' },
            { id: 't2', title: 'Deadlocks', status: 'Not Started' },
            { id: 't3', title: 'Memory Management', status: 'In Progress', difficulty: 'Medium' },
          ],
        },
        {
          id: 'u2',
          title: 'Unit 2: Networking',
          unit_number: 2,
          topics: [
            { id: 't4', title: 'TCP/IP Protocol', status: 'Not Started' },
          ],
        },
      ],
    };

    const newDraft = {
      units: [
        {
          title: 'Unit 1: Operating Systems',
          unit_number: 1,
          topics: [
            { title: 'Process Scheduling', difficulty: 'Medium' },
            // Deadlocks removed
            { title: 'Memory Management Techniques', difficulty: 'Hard' }, // renamed + modified
            { title: 'File Systems', difficulty: 'Easy' }, // new topic
          ],
        },
        // Unit 2 removed
        {
          title: 'Unit 3: Security',
          unit_number: 3,
          topics: [
            { title: 'Encryption Basics', difficulty: 'Easy' },
          ],
        },
      ],
    };

    const diff = computeSyllabusDiff(existing, newDraft);

    expect(diff.hasChanges).toBe(true);
    expect(diff.summary.addedUnits).toBe(1); // Unit 3
    expect(diff.summary.removedUnits).toBe(1); // Unit 2
    expect(diff.summary.modifiedUnits).toBeGreaterThanOrEqual(1);

    // Deadlocks should be flagged as removed
    const removedTopics = diff.topicChanges.filter((c) => c.changeType === 'removed');
    expect(removedTopics.some((r) => r.existing.title === 'Deadlocks')).toBe(true);

    // File Systems should be added
    const addedTopics = diff.topicChanges.filter((c) => c.changeType === 'added');
    expect(addedTopics.some((a) => a.incoming.title === 'File Systems')).toBe(true);

    // Memory Management -> Memory Management Techniques should be renamed
    const renamedTopics = diff.topicChanges.filter((c) => c.changeType === 'renamed');
    expect(renamedTopics.some(
      (r) => r.existing.title === 'Memory Management' && r.incoming.title === 'Memory Management Techniques'
    )).toBe(true);

    // Summary is human-readable
    const summary = formatDiffSummary(diff);
    expect(summary).toContain('added');
    expect(summary).toContain('removed');
  });

  it('reports no changes when drafts are identical', () => {
    const existing = {
      units: [
        {
          id: 'u1',
          title: 'Unit 1',
          unit_number: 1,
          topics: [
            { id: 't1', title: 'Topic Alpha', status: 'Not Started' },
          ],
        },
      ],
    };

    const newDraft = {
      units: [
        {
          title: 'Unit 1',
          unit_number: 1,
          topics: [{ title: 'Topic Alpha' }],
        },
      ],
    };

    const diff = computeSyllabusDiff(existing, newDraft);
    expect(diff.hasChanges).toBe(false);
    expect(formatDiffSummary(diff)).toContain('No structural changes');
  });

  it('preserves study history flags on removed topics', () => {
    const existing = {
      units: [
        {
          id: 'u1',
          title: 'Unit 1',
          unit_number: 1,
          topics: [
            { id: 't1', title: 'Completed Topic', status: 'Completed', completed_at: '2026-11-01' },
            { id: 't2', title: 'Fresh Topic', status: 'Not Started' },
          ],
        },
      ],
    };

    const newDraft = {
      units: [
        { title: 'Unit 1', unit_number: 1, topics: [] },
      ],
    };

    const diff = computeSyllabusDiff(existing, newDraft);
    const removed = diff.topicChanges.filter((c) => c.changeType === 'removed');
    expect(removed).toHaveLength(2);

    const completedRemoval = removed.find((r) => r.existing.title === 'Completed Topic');
    expect(completedRemoval.hasStudyHistory).toBe(true);

    const freshRemoval = removed.find((r) => r.existing.title === 'Fresh Topic');
    expect(freshRemoval.hasStudyHistory).toBe(false);
  });
});
