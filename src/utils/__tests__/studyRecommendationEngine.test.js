import { describe, expect, it } from 'vitest';
import { generateStudyRecommendations } from '../studyRecommendationEngine';

describe('studyRecommendationEngine', () => {
  it('prioritizes urgent weak topics with approaching exams and explains reasons', () => {
    const today = '2026-11-29';
    const result = generateStudyRecommendations({
      todayStr: today,
      exams: [
        {
          id: 'ex-db',
          subject_id: 'sub-db',
          exam_name: 'DBMS Final',
          exam_date: '2026-12-02', // 3 days away
        },
        {
          id: 'ex-hist',
          subject_id: 'sub-hist',
          exam_name: 'History Quiz',
          exam_date: '2026-12-28',
        },
      ],
      subjects: [
        {
          id: 'sub-hist',
          name: 'World History',
          confidence_level: 5,
          units: [
            {
              id: 'u-h1',
              unit_number: 1,
              title: 'Intro',
              topics: [
                {
                  id: 't-h1',
                  title: 'Renaissance Overview',
                  status: 'Not Started',
                  difficulty: 'Easy',
                  estimated_duration: 30,
                },
              ],
            },
          ],
        },
        {
          id: 'sub-db',
          name: 'Database Systems',
          confidence_level: 2,
          units: [
            {
              id: 'u-d1',
              unit_number: 3,
              title: 'Schema Design',
              topics: [
                {
                  id: 't-norm',
                  title: 'Normalization (BCNF)',
                  status: 'Needs Revision',
                  difficulty: 'Hard',
                  estimated_duration: 40,
                },
                {
                  id: 't-done',
                  title: 'ER Diagrams',
                  status: 'Completed',
                  difficulty: 'Easy',
                  estimated_duration: 25,
                },
              ],
            },
          ],
        },
      ],
      tasks: [
        {
          id: 'tk-1',
          subject_id: 'sub-db',
          topic_id: 't-norm',
          status: 'To Do',
          priority: 'High',
          due_date: '2026-11-29',
        },
      ],
    });

    expect(result.topRecommendation).toBeTruthy();
    expect(result.topRecommendation.topicId).toBe('t-norm');
    expect(result.topRecommendation.subjectName).toBe('Database Systems');
    expect(result.topRecommendation.priorityLevel).toBe('Critical');
    expect(result.topRecommendation.recommendedMinutes).toBeGreaterThanOrEqual(45);
    expect(result.topRecommendation.reasons.some((r) => /revision/i.test(r))).toBe(true);
    expect(result.topRecommendation.reasons.some((r) => /confidence/i.test(r))).toBe(true);
    expect(result.recommendations.some((r) => r.topicId === 't-done')).toBe(false);
  });

  it('includes due spaced revisions and skips snoozed topics', () => {
    const today = '2026-11-29';
    const subjects = [
      {
        id: 'sub-1',
        name: 'Algorithms',
        confidence_level: 3,
        units: [
          {
            id: 'u-1',
            unit_number: 1,
            title: 'Graphs',
            topics: [
              {
                id: 't-rev',
                title: 'Dijkstra Shortest Path',
                status: 'Completed',
                next_revision_date: '2026-11-28',
                revision_stage: 1,
                difficulty: 'Hard',
                estimated_duration: 35,
              },
              {
                id: 't-next',
                title: 'Topological Sort',
                status: 'In Progress',
                difficulty: 'Medium',
                estimated_duration: 30,
              },
            ],
          },
        ],
      },
    ];

    const firstPass = generateStudyRecommendations({ subjects, todayStr: today });
    expect(firstPass.topRecommendation.topicId).toBe('t-rev');
    expect(firstPass.topRecommendation.kind).toBe('revision');

    const afterSnooze = generateStudyRecommendations({
      subjects,
      todayStr: today,
      snoozedIds: ['topic:t-rev'],
    });
    expect(afterSnooze.topRecommendation.topicId).toBe('t-next');
  });

  it('surfaces subject setup guidance when a subject has zero syllabus topics', () => {
    const result = generateStudyRecommendations({
      subjects: [
        {
          id: 'sub-empty',
          name: 'Operating Systems',
          units: [],
        },
      ],
    });

    expect(result.topRecommendation?.kind).toBe('subject_setup');
    expect(result.topRecommendation?.subjectId).toBe('sub-empty');
  });

  it('adapts recommended topics and block length for Low vs High energy', () => {
    const subjects = [
      {
        id: 's1',
        name: 'Physics',
        confidence_level: 3,
        units: [
          {
            id: 'u1',
            unit_number: 1,
            topics: [
              {
                id: 't-hard',
                title: 'Maxwell Equations Derivation',
                status: 'Not Started',
                difficulty: 'Hard',
                estimated_duration: 50,
              },
              {
                id: 't-easy',
                title: 'Units & Vectors Review',
                status: 'Needs Revision',
                difficulty: 'Easy',
                estimated_duration: 30,
              },
            ],
          },
        ],
      },
    ];

    const low = generateStudyRecommendations({ subjects, energyLevel: 'Low' });
    const high = generateStudyRecommendations({ subjects, energyLevel: 'High' });

    expect(low.topRecommendation.topicId).toBe('t-easy');
    expect(low.topRecommendation.recommendedMinutes).toBeLessThanOrEqual(35);
    expect(high.topRecommendation.topicId).toBe('t-hard');
    expect(high.topRecommendation.recommendedMinutes).toBeGreaterThanOrEqual(50);
  });

  it('adapts score and recommended block duration from user feedback', () => {
    const subjects = [
      {
        id: 's1',
        name: 'Physics',
        confidence_level: 3,
        units: [
          {
            id: 'u1',
            unit_number: 1,
            topics: [
              {
                id: 't1',
                title: 'Wave Optics',
                status: 'Not Started',
                difficulty: 'Hard',
                estimated_duration: 50,
              },
              {
                id: 't2',
                title: 'Ray Optics',
                status: 'Not Started',
                difficulty: 'Medium',
                estimated_duration: 40,
              },
            ],
          },
        ],
      },
    ];

    const adapted = generateStudyRecommendations({
      subjects,
      feedbackMap: {
        'topic:t1': { type: 'too_much_time' },
        'topic:t2': { type: 'helpful' },
      },
    });

    const t1Rec = adapted.recommendations.find((r) => r.topicId === 't1');
    expect(t1Rec.recommendedMinutes).toBeLessThanOrEqual(25);
    expect(adapted.topRecommendation.topicId).toBe('t2');
  });
});
