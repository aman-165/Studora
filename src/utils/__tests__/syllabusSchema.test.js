import { describe, expect, it } from 'vitest';
import { extractSyllabusDeterministically } from '@/utils/academic/localSyllabusExtractor';
import { validateAndNormalizeSyllabusPayload } from '@/utils/academic/syllabusSchema';

describe('syllabusSchema & localSyllabusExtractor', () => {
  it('extracts units, subtopics, outcomes, and metadata without fabricating missing dates', () => {
    const sample = `
      Course Title: Database Management Systems
      Course Code: CS401
      Semester: Semester 4
      Credits: 4

      Course Outcomes:
      CO1: Design normalized relational schemas.

      Unit 1: Relational Model & SQL
      - Keys and Integrity Constraints: Primary Key, Foreign Key, Candidate Key
      - Relational Algebra | Numerical | Hard | 50
    `;

    const extracted = extractSyllabusDeterministically(sample);
    const normalized = validateAndNormalizeSyllabusPayload(extracted, {
      existingSubjects: [],
    });

    expect(normalized.subject.name).toBe('Database Management Systems');
    expect(normalized.subject.code).toBe('CS401');
    expect(normalized.subject.credits).toBe(4);
    expect(normalized.subject.exam_date).toBeNull();
    expect(normalized.course_outcomes).toHaveLength(1);
    expect(normalized.units).toHaveLength(1);
    expect(normalized.units[0].topics).toHaveLength(2);
    expect(normalized.units[0].topics[0].subtopics).toEqual([
      'Primary Key',
      'Foreign Key',
      'Candidate Key',
    ]);
    expect(normalized.units[0].topics[1].topic_type).toBe('Numerical');
  });

  it('deduplicates duplicate units/topics and detects existing subject duplicates', () => {
    const normalized = validateAndNormalizeSyllabusPayload(
      {
        subject: { name: 'Operating Systems', code: 'CS502' },
        units: [
          {
            unit_number: 1,
            title: 'Processes',
            topics: [
              { title: 'Scheduling' },
              { title: 'Scheduling' },
            ],
          },
          {
            unit_number: 1,
            title: 'Processes',
            topics: [{ title: 'Threads' }],
          },
        ],
      },
      {
        existingSubjects: [{ id: 's1', name: 'Operating Systems', subject_code: 'CS502' }],
      }
    );

    expect(normalized.units).toHaveLength(1);
    expect(normalized.units[0].topics.map((t) => t.title)).toEqual([
      'Scheduling',
      'Threads',
    ]);
    expect(normalized.duplicateMatch?.id).toBe('s1');
    expect(normalized.stats.duplicateUnitsMerged).toBe(1);
    expect(normalized.stats.duplicateTopicsRemoved).toBe(1);
  });

  it('parses university PDF-style UNIT - I headers and comma-separated topics', () => {
    const pdfText = `
      CS502 Operating Systems
      UNIT - I Process Management
      Process Lifecycle, CPU Scheduling Algorithms, Semaphores, Mutex Locks.
      UNIT - II Memory Management
      Paging, Segmentation, Virtual Memory, Page Replacement Policies.
    `;

    const extracted = extractSyllabusDeterministically(pdfText);
    expect(extracted.subject.code).toBe('CS502');
    expect(extracted.units).toHaveLength(2);
    expect(extracted.units[0].topics.length).toBeGreaterThanOrEqual(4);
    expect(extracted.units[1].topics.length).toBeGreaterThanOrEqual(4);
  });
});
