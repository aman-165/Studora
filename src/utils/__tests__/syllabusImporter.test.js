import { describe, expect, it } from 'vitest';
import { parseBulkSyllabusInput } from '../syllabusImporter';

describe('syllabusImporter', () => {
  it('parses outline text with Unit headings, bullets, and optional pipe metadata', () => {
    const result = parseBulkSyllabusInput(`
      Unit 1: Process Management
      - Processes & Threads | Easy | 25
      - CPU Scheduling | Hard | 50
      Unit 2: Memory
      1. Virtual Memory & Paging | Medium | 45
    `);

    expect(result.errors).toEqual([]);
    expect(result.totalTopics).toBe(3);
    expect(result.units).toHaveLength(2);
    expect(result.units[0]).toMatchObject({
      unit_number: 1,
      title: 'Process Management',
    });
    expect(result.units[0].topics[1]).toEqual({
      title: 'CPU Scheduling',
      difficulty: 'Hard',
      estimated_duration: 50,
      status: 'Not Started',
    });
  });

  it('parses CSV rows into grouped units with sanitized bounds', () => {
    const result = parseBulkSyllabusInput(`
      Unit,Topic,Difficulty,Duration
      "Unit 1: Algebra","Eigenvalues, Eigenvectors",Hard,40
      "Unit 1: Algebra",Linear Maps,Medium,30
      "Unit 2: Calculus",Taylor Series,Easy,999
    `);

    expect(result.errors).toEqual([]);
    expect(result.totalTopics).toBe(3);
    expect(result.units).toHaveLength(2);
    expect(result.units[0].topics[0].title).toBe('Eigenvalues, Eigenvectors');
    expect(result.units[1].topics[0].estimated_duration).toBe(360);
  });

  it('returns clear validation errors for empty input', () => {
    const empty = parseBulkSyllabusInput('   ');
    expect(empty.totalTopics).toBe(0);
    expect(empty.errors.length).toBeGreaterThan(0);
  });
});
