import { describe, expect, it } from 'vitest';
import { buildLocalStudyMaterial } from '@/utils/academic/studyMaterialBuilder';

describe('studyMaterialBuilder', () => {
  it('grounds study notes in student uploaded source text with source_based provenance', () => {
    const result = buildLocalStudyMaterial({
      topic: { id: 't1', title: 'Virtual Memory' },
      subjectName: 'Operating Systems',
      materialType: 'formulas',
      sourceText: `
        Effective Access Time = (1 - p) * ma + p * page_fault_time
        Hit ratio h measures TLB efficiency during address translation.
      `,
    });

    expect(result.provenance).toBe('source_based');
    expect(result.content).toContain('Effective Access Time');
    expect(result.structured_items.length).toBeGreaterThanOrEqual(1);
  });

  it('tags synthesized flashcards as ai_generated when no source material is uploaded', () => {
    const result = buildLocalStudyMaterial({
      topic: {
        id: 't2',
        title: 'Deadlocks',
        subtopics: ['Mutual Exclusion', 'Hold and Wait'],
      },
      materialType: 'flashcards',
      sourceText: '',
    });

    expect(result.provenance).toBe('ai_generated');
    expect(result.structured_items.length).toBeGreaterThanOrEqual(3);
  });
});
