import { supabase } from '@/lib/supabase';
import { getDaysRemaining } from '@/utils/dateUtils';
import { throwServiceError } from '@/utils/errorHandler';
import { evaluateSubjectPriority } from '@/utils/priorityEngine';
import { computeNextRevisionPlan } from '@/utils/revisionScheduler';
import { evaluateTopicMastery } from '@/utils/topicMastery';
import {
  assertServiceReady,
  validateSubjectPayload,
  validateTopicPayload,
  validateUnitPayload,
} from '@/utils/validation';

function enrichSubject(subject, exams = [], sessions = []) {
  const sortedUnits = [...(subject.units || [])]
    .sort((a, b) => (a.unit_number || 0) - (b.unit_number || 0))
    .map((unit) => {
      const allUnitTopics = [...(unit.topics || [])]
        .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
        .map((topic) => ({
          ...topic,
          mastery: evaluateTopicMastery(topic, {
            subjectConfidence: subject.confidence_level,
          }),
        }));

      const subtopicsByParent = {};
      for (const item of allUnitTopics) {
        if (item.parent_topic_id) {
          subtopicsByParent[item.parent_topic_id] =
            subtopicsByParent[item.parent_topic_id] || [];
          subtopicsByParent[item.parent_topic_id].push(item);
        }
      }

      const topics = allUnitTopics
        .filter((t) => !t.parent_topic_id)
        .map((t) => ({
          ...t,
          subtopics: subtopicsByParent[t.id] || [],
        }));

      const totalTopics = topics.length;
      const completedTopics = topics.filter(
        (t) => t.status === 'Completed'
      ).length;
      const revisionTopics = topics.filter(
        (t) => t.status === 'Needs Revision'
      ).length;
      const completionPercentage =
        totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

      return {
        ...unit,
        topics,
        totalTopics,
        completedTopics,
        revisionTopics,
        completionPercentage,
      };
    });

  const allTopics = sortedUnits.flatMap((u) => u.topics);
  const totalTopics = allTopics.length;
  const completedTopics = allTopics.filter(
    (t) => t.status === 'Completed'
  ).length;
  const masteredTopics = allTopics.filter(
    (t) => t.mastery?.tier === 'Mastered'
  ).length;
  const masteryPercentage =
    totalTopics > 0
      ? Math.round(
          allTopics.reduce((sum, t) => sum + Number(t.mastery?.score || 0), 0) /
            totalTopics
        )
      : 0;
  const revisionTopics = allTopics.filter(
    (t) => t.status === 'Needs Revision'
  ).length;
  const inProgressTopics = allTopics.filter(
    (t) => t.status === 'In Progress'
  ).length;
  const pendingTopics = totalTopics - completedTopics;
  const remainingEstimatedMinutes = allTopics
    .filter((t) => t.status !== 'Completed')
    .reduce((sum, t) => sum + Number(t.estimated_duration || 30), 0);
  const completionPercentage =
    totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

  const subjectMinutes = sessions
    .filter(
      (s) =>
        s.subject_id === subject.id &&
        (s.completed || s.status === 'Completed')
    )
    .reduce((sum, s) => sum + Number(s.duration || 0), 0);

  const upcomingSubjectExams = exams
    .filter((e) => e.subject_id === subject.id)
    .map((e) => ({ ...e, daysRemaining: getDaysRemaining(e.exam_date) }))
    .filter((e) => e.daysRemaining !== null && e.daysRemaining >= 0)
    .sort((a, b) => a.daysRemaining - b.daysRemaining);

  const effectiveExamDate =
    upcomingSubjectExams[0]?.exam_date || subject.exam_date || null;
  const daysRemaining = getDaysRemaining(effectiveExamDate);

  const priority = evaluateSubjectPriority(
    { ...subject, exam_date: effectiveExamDate },
    {
      completionPercentage,
      pendingTopics,
      totalTopics,
      revisionTopics,
      daysRemaining,
      units: sortedUnits,
      remainingEstimatedMinutes,
    }
  );

  return {
    ...subject,
    units: sortedUnits,
    totalTopics,
    completedTopics,
    masteredTopics,
    masteryPercentage,
    pendingTopics,
    revisionTopics,
    inProgressTopics,
    completionPercentage,
    totalStudyHours: Number((subjectMinutes / 60).toFixed(1)),
    effectiveExamDate,
    daysRemaining,
    upcomingExam: upcomingSubjectExams[0] || null,
    priority,
  };
}

export async function fetchSubjectsWithDetails(userId) {
  if (!supabase || !userId) {
    throw new Error('Supabase client or user session is unavailable.');
  }

  const [subjectsRes, examsRes, sessionsRes] = await Promise.all([
    supabase
      .from('subjects')
      .select(
        `
        *,
        units (
          id,
          subject_id,
          title,
          unit_number,
          created_at,
          topics (
            *
          )
        )
      `
      )
      .eq('user_id', userId)
      .order('created_at', { ascending: true }),
    supabase
      .from('exams')
      .select('*')
      .eq('user_id', userId)
      .order('exam_date', { ascending: true }),
    supabase
      .from('study_sessions')
      .select('id, subject_id, duration, completed, status')
      .eq('user_id', userId),
  ]);

  if (subjectsRes.error) throw subjectsRes.error;
  if (examsRes.error) throw examsRes.error;
  if (sessionsRes.error) throw sessionsRes.error;

  const exams = examsRes.data || [];
  const sessions = sessionsRes.data || [];

  return (subjectsRes.data || []).map((subject) =>
    enrichSubject(subject, exams, sessions)
  );
}

export async function fetchSubjectById(userId, subjectId) {
  if (!supabase || !userId || !subjectId) {
    throw new Error('Missing subject or user details.');
  }

  const [subjectRes, examsRes, sessionsRes] = await Promise.all([
    supabase
      .from('subjects')
      .select(
        `
        *,
        units (
          id,
          subject_id,
          title,
          unit_number,
          created_at,
          topics (
            *
          )
        )
      `
      )
      .eq('id', subjectId)
      .eq('user_id', userId)
      .maybeSingle(),
    supabase
      .from('exams')
      .select('*')
      .eq('user_id', userId)
      .eq('subject_id', subjectId)
      .order('exam_date', { ascending: true }),
    supabase
      .from('study_sessions')
      .select('id, subject_id, duration, completed, status')
      .eq('user_id', userId)
      .eq('subject_id', subjectId),
  ]);

  if (subjectRes.error) throw subjectRes.error;
  if (examsRes.error) throw examsRes.error;
  if (sessionsRes.error) throw sessionsRes.error;

  if (!subjectRes.data) return null;

  return enrichSubject(
    subjectRes.data,
    examsRes.data || [],
    sessionsRes.data || []
  );
}

export async function createSubject(userId, payload) {
  assertServiceReady(supabase, userId);
  const clean = validateSubjectPayload(payload);

  const { data, error } = await supabase
    .from('subjects')
    .insert({
      user_id: userId,
      ...clean,
    })
    .select()
    .single();

  if (error) throwServiceError(error, 'Failed to create subject.');
  return data;
}

export async function updateSubject(subjectId, payload, userId) {
  assertServiceReady(supabase, userId);
  const clean = validateSubjectPayload(payload);

  const { data, error } = await supabase
    .from('subjects')
    .update({
      ...clean,
      updated_at: new Date().toISOString(),
    })
    .eq('id', subjectId)
    .eq('user_id', userId)
    .select()
    .single();

  if (error) throwServiceError(error, 'Failed to update subject.');
  return data;
}

export async function deleteSubject(subjectId, userId) {
  assertServiceReady(supabase, userId);
  const { error } = await supabase
    .from('subjects')
    .delete()
    .eq('id', subjectId)
    .eq('user_id', userId);
  if (error) throwServiceError(error, 'Failed to delete subject.');
}

export async function createUnit(subjectId, payload) {
  assertServiceReady(supabase, null, { requireUser: false });
  const clean = validateUnitPayload(payload);

  const { data, error } = await supabase
    .from('units')
    .insert({
      subject_id: subjectId,
      ...clean,
    })
    .select()
    .single();

  if (error) throwServiceError(error, 'Failed to create unit.');
  return data;
}

export async function updateUnit(unitId, payload) {
  assertServiceReady(supabase, null, { requireUser: false });
  const clean = validateUnitPayload(payload);

  const { data, error } = await supabase
    .from('units')
    .update(clean)
    .eq('id', unitId)
    .select()
    .single();

  if (error) throwServiceError(error, 'Failed to update unit.');
  return data;
}

export async function deleteUnit(unitId) {
  assertServiceReady(supabase, null, { requireUser: false });
  const { error } = await supabase.from('units').delete().eq('id', unitId);
  if (error) throwServiceError(error, 'Failed to delete unit.');
}

const EXTENDED_TOPIC_KEYS = [
  'parent_topic_id',
  'description',
  'learning_objectives',
  'topic_type',
  'importance',
  'prerequisites',
  'provenance',
];

function stripExtendedTopicFields(payload = {}) {
  const next = { ...payload };
  for (const key of EXTENDED_TOPIC_KEYS) delete next[key];
  return next;
}

export async function createTopic(unitId, payload) {
  assertServiceReady(supabase, null, { requireUser: false });
  const clean = validateTopicPayload(payload, { partial: false });

  let { data, error } = await supabase
    .from('topics')
    .insert({
      unit_id: unitId,
      ...clean,
    })
    .select()
    .single();

  if (error && (error.code === '42703' || error.code === 'PGRST204')) {
    const legacy = stripExtendedTopicFields(clean);
    ({ data, error } = await supabase
      .from('topics')
      .insert({
        unit_id: unitId,
        ...legacy,
      })
      .select()
      .single());
  }

  if (error) throwServiceError(error, 'Failed to create topic.');
  return data;
}

export async function updateTopic(topicId, payload) {
  assertServiceReady(supabase, null, { requireUser: false });
  const updates = validateTopicPayload(payload, { partial: true });

  let { data, error } = await supabase
    .from('topics')
    .update(updates)
    .eq('id', topicId)
    .select()
    .single();

  if (error && (error.code === '42703' || error.code === 'PGRST204')) {
    const legacy = stripExtendedTopicFields(updates);
    ({ data, error } = await supabase
      .from('topics')
      .update(legacy)
      .eq('id', topicId)
      .select()
      .single());
  }

  if (error) throwServiceError(error, 'Failed to update topic.');
  return data;
}

export async function deleteTopic(topicId) {
  assertServiceReady(supabase, null, { requireUser: false });
  const { error } = await supabase.from('topics').delete().eq('id', topicId);
  if (error) throwServiceError(error, 'Failed to delete topic.');
}

export async function completeTopicRevision(
  topic,
  { confidenceRating = 3, examDate = null, intervals } = {}
) {
  assertServiceReady(supabase, null, { requireUser: false });
  const boundedConfidence = Math.min(5, Math.max(1, Math.round(Number(confidenceRating || 3))));
  const plan = computeNextRevisionPlan({
    currentStage: topic.revision_stage || 0,
    confidenceRating: boundedConfidence,
    examDate: examDate || topic.examDate || null,
    intervals,
  });

  const { data, error } = await supabase
    .from('topics')
    .update({
      status: 'Completed',
      completed_at: topic.completed_at || new Date().toISOString(),
      revision_stage: plan.nextStage,
      next_revision_date: plan.nextRevisionDate,
      last_revised_at: new Date().toISOString(),
      confidence_rating: boundedConfidence,
    })
    .eq('id', topic.id)
    .select()
    .single();

  if (error) throwServiceError(error, 'Failed to record topic revision.');

  return { topic: data, plan };
}

export async function setSubjectArchived(subjectId, isArchived, userId) {
  assertServiceReady(supabase, userId);

  const { data, error } = await supabase
    .from('subjects')
    .update({
      is_archived: Boolean(isArchived),
      archived_at: isArchived ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', subjectId)
    .eq('user_id', userId)
    .select()
    .single();

  if (error) {
    if (error.code === '42703') {
      throw new Error(
        'Subject archiving requires migration 007_subject_archive.sql in your workspace database.'
      );
    }
    throwServiceError(error, 'Failed to update archive status.');
  }
  return data;
}

export async function bulkImportSyllabus(
  subjectId,
  unitsToImport = [],
  existingUnits = []
) {
  assertServiceReady(supabase, null, { requireUser: false });
  if (!subjectId) throw new Error('Subject ID is required.');

  const existingByNumber = new Map();
  const existingByTitle = new Map();
  for (const unit of existingUnits) {
    if (unit.unit_number) existingByNumber.set(Number(unit.unit_number), unit);
    if (unit.title) existingByTitle.set(unit.title.trim().toLowerCase(), unit);
  }

  let topicsAdded = 0;

  for (const unitSpec of unitsToImport) {
    let targetUnit =
      existingByNumber.get(Number(unitSpec.unit_number)) ||
      existingByTitle.get(unitSpec.title.trim().toLowerCase()) ||
      null;

    if (!targetUnit) {
      targetUnit = await createUnit(subjectId, {
        title: unitSpec.title,
        unit_number: unitSpec.unit_number,
      });
      existingByNumber.set(Number(targetUnit.unit_number), targetUnit);
      existingByTitle.set(targetUnit.title.trim().toLowerCase(), targetUnit);
    }

    const topicRows = (unitSpec.topics || []).map((t) => ({
      unit_id: targetUnit.id,
      ...validateTopicPayload(t, { partial: false }),
    }));

    if (topicRows.length > 0) {
      const { error } = await supabase.from('topics').insert(topicRows);
      if (error) throwServiceError(error, 'Failed to import topics.');
      topicsAdded += topicRows.length;
    }
  }

  return { topicsAdded };
}

/**
 * Clones a subject's structural units and topics without copying study logs,
 * completion history, revision timestamps, tasks, or exams.
 */
export async function duplicateSubjectStructure(userId, sourceSubject) {
  assertServiceReady(supabase, userId);
  if (!sourceSubject?.name) {
    throw new Error('Source subject details are required.');
  }

  const createdSubject = await createSubject(userId, {
    name: `${sourceSubject.name} (Copy)`,
    subject_code: sourceSubject.subject_code || '',
    semester: sourceSubject.semester || '',
    color: sourceSubject.color || '#2563EB',
    total_units: (sourceSubject.units || []).length || sourceSubject.total_units || 0,
    difficulty: sourceSubject.difficulty || 'Medium',
    confidence_level: sourceSubject.confidence_level || 3,
    target_grade: sourceSubject.target_grade || '',
    notes: sourceSubject.notes || '',
    exam_date: null,
  });

  const sortedUnits = [...(sourceSubject.units || [])].sort(
    (a, b) => (a.unit_number || 0) - (b.unit_number || 0)
  );

  for (const unit of sortedUnits) {
    const newUnit = await createUnit(createdSubject.id, {
      title: unit.title,
      unit_number: unit.unit_number,
    });

    const clonedTopics = (unit.topics || []).map((t) => ({
      unit_id: newUnit.id,
      ...validateTopicPayload(
        {
          title: t.title,
          status: 'Not Started',
          difficulty: t.difficulty || 'Medium',
          notes: t.notes || '',
          estimated_duration: t.estimated_duration || 30,
        },
        { partial: false }
      ),
    }));

    if (clonedTopics.length > 0) {
      const { error } = await supabase.from('topics').insert(clonedTopics);
      if (error) throwServiceError(error, 'Failed to clone syllabus topics.');
    }
  }

  return createdSubject;
}
