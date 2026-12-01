import { supabase } from '@/lib/supabase';
import { updateAcademicDocumentResult } from '@/services/ai/documentProcessingService';
import { createSubject, createUnit } from '@/services/subjectService';
import { throwServiceError } from '@/utils/errorHandler';
import { assertServiceReady, validateTopicPayload } from '@/utils/validation';

function cleanArray(arr = []) {
  return Array.isArray(arr) ? arr.map((item) => String(item).trim()).filter(Boolean) : [];
}

function buildTopicPayload(topic, unitId, { documentRecordId = null, extendedSchema = true } = {}) {
  const base = validateTopicPayload(
    {
      title: topic.title,
      status: 'Not Started',
      difficulty: topic.difficulty || 'Medium',
      notes: topic.description || '',
      estimated_duration: topic.estimated_minutes || 35,
    },
    { partial: false }
  );

  if (!extendedSchema) {
    return {
      unit_id: unitId,
      ...base,
    };
  }

  return {
    unit_id: unitId,
    ...base,
    description: String(topic.description || '').slice(0, 600),
    learning_objectives: cleanArray(topic.learning_objectives),
    topic_type: topic.topic_type || 'Theory',
    importance: topic.importance || 'Core',
    prerequisites: cleanArray(topic.prerequisites),
    provenance: topic.provenance || 'extracted',
    extraction_confidence: topic.confidence ?? null,
    source_document_id: documentRecordId || null,
  };
}

/**
 * Persists a user-reviewed and approved syllabus hierarchy (Subject -> Units -> Topics -> Subtopics)
 * into Supabase safely. Compatible with schemas both before and after migration 008.
 */
export async function commitApprovedSyllabusStructure({
  userId,
  draft,
  color = '#2563EB',
  documentRecordId = null,
}) {
  assertServiceReady(supabase, userId);

  const subjectInfo = draft?.subject || {};
  const units = (draft?.units || []).filter((u) => String(u?.title || '').trim());

  if (!String(subjectInfo.name || '').trim()) {
    throw new Error('Subject name is required before creating the syllabus.');
  }

  // Create Subject first using validated subjectService helper
  const subjectNotesParts = [];
  if (draft?.exam_info?.marks_distribution) {
    subjectNotesParts.push(`Marks Distribution: ${draft.exam_info.marks_distribution}`);
  }
  if (draft?.exam_info?.notes) {
    subjectNotesParts.push(draft.exam_info.notes);
  }
  if (draft?.course_outcomes?.length) {
    subjectNotesParts.push(`Course Outcomes:\n- ${draft.course_outcomes.slice(0, 8).join('\n- ')}`);
  }

  const createdSubject = await createSubject(userId, {
    name: subjectInfo.name.trim(),
    subject_code: subjectInfo.code || '',
    semester: subjectInfo.semester || '',
    color,
    total_units: units.length,
    difficulty: 'Medium',
    confidence_level: 3,
    exam_date: subjectInfo.exam_date || null,
    notes: subjectNotesParts.join('\n\n').slice(0, 2000),
  });

  // Persist optional 008 extended subject metadata if columns are available
  try {
    await supabase
      .from('subjects')
      .update({
        credits: subjectInfo.credits ?? null,
        course_outcomes: cleanArray(draft?.course_outcomes),
        reference_materials: cleanArray(draft?.reference_materials),
        practical_work: cleanArray(draft?.practical_work),
        marks_distribution: draft?.exam_info?.marks_distribution
          ? { summary: draft.exam_info.marks_distribution }
          : null,
        source_document_id: documentRecordId || null,
      })
      .eq('id', createdSubject.id)
      .eq('user_id', userId);
  } catch {
    // Graceful fallback if migration 008 has not been run yet.
  }

  let unitsCreated = 0;
  let topicsCreated = 0;
  let subtopicsCreated = 0;
  let supportsExtendedTopics = true;

  for (const unitSpec of units) {
    const createdUnit = await createUnit(createdSubject.id, {
      title: unitSpec.title,
      unit_number: unitSpec.unit_number || unitsCreated + 1,
    });
    unitsCreated += 1;

    const topicSpecs = (unitSpec.topics || []).filter((t) => String(t?.title || '').trim());
    if (topicSpecs.length === 0) continue;

    let insertedParents = [];
    if (supportsExtendedTopics) {
      const extRows = topicSpecs.map((t) =>
        buildTopicPayload(t, createdUnit.id, { documentRecordId, extendedSchema: true })
      );
      const { data, error } = await supabase
        .from('topics')
        .insert(extRows)
        .select('id, title');

      if (error && (error.code === '42703' || error.code === 'PGRST204')) {
        supportsExtendedTopics = false;
      } else if (error) {
        throwServiceError(error, 'Failed to save extracted topics.');
      } else {
        insertedParents = data || [];
      }
    }

    if (!supportsExtendedTopics) {
      const legacyRows = topicSpecs.map((t) => {
        const subLine = cleanArray(t.subtopics).length
          ? `Subtopics: ${cleanArray(t.subtopics).join(', ')}`
          : '';
        return buildTopicPayload(
          {
            ...t,
            description: [t.description, subLine].filter(Boolean).join('\n'),
          },
          createdUnit.id,
          { extendedSchema: false }
        );
      });
      const { data, error } = await supabase
        .from('topics')
        .insert(legacyRows)
        .select('id, title');
      if (error) throwServiceError(error, 'Failed to save extracted topics.');
      insertedParents = data || [];
    }

    topicsCreated += insertedParents.length;

    // Insert nested subtopics when 008 parent_topic_id is supported
    if (supportsExtendedTopics) {
      const subtopicRows = [];
      topicSpecs.forEach((spec, idx) => {
        const parentId = insertedParents[idx]?.id;
        if (!parentId) return;
        for (const subTitle of cleanArray(spec.subtopics)) {
          subtopicRows.push({
            ...buildTopicPayload(
              {
                title: subTitle,
                topic_type: spec.topic_type || 'Theory',
                difficulty: spec.difficulty || 'Medium',
                estimated_minutes: 20,
                importance: 'Supporting',
                provenance: spec.provenance || 'extracted',
              },
              createdUnit.id,
              { documentRecordId, extendedSchema: true }
            ),
            parent_topic_id: parentId,
          });
        }
      });

      if (subtopicRows.length > 0) {
        const { error: subErr } = await supabase.from('topics').insert(subtopicRows);
        if (!subErr) {
          subtopicsCreated += subtopicRows.length;
        }
      }
    }
  }

  if (documentRecordId) {
    await updateAcademicDocumentResult(documentRecordId, userId, {
      status: 'applied',
      subjectId: createdSubject.id,
    });
  }

  return {
    subject: createdSubject,
    unitsCreated,
    topicsCreated,
    subtopicsCreated,
  };
}

/**
 * Applies user-approved changes from `computeSyllabusDiff` onto an existing subject.
 * Preserves completed topics, study logs, and revision history — never silently deletes data.
 */
export async function applySyllabusUpdateDiff({
  userId,
  subject,
  diff,
  approvals = {},
  documentRecordId = null,
}) {
  assertServiceReady(supabase, userId);
  if (!subject?.id || !diff) {
    throw new Error('Subject and syllabus diff are required.');
  }

  let unitsAdded = 0;
  let topicsAdded = 0;
  let topicsUpdated = 0;
  let topicsArchived = 0;
  let topicsRemoved = 0;

  // 1. Add approved new units & their topics
  for (let i = 0; i < (diff.addedUnits || []).length; i += 1) {
    if (!approvals[`add-unit-${i}`]) continue;
    const unitSpec = diff.addedUnits[i];
    const createdUnit = await createUnit(subject.id, {
      title: unitSpec.title,
      unit_number: unitSpec.unit_number || (subject.units?.length || 0) + unitsAdded + 1,
    });
    unitsAdded += 1;

    const topicSpecs = (unitSpec.topics || []).filter((t) => String(t?.title || '').trim());
    if (topicSpecs.length > 0) {
      const extRows = topicSpecs.map((t) =>
        buildTopicPayload(t, createdUnit.id, { documentRecordId, extendedSchema: true })
      );
      const { error } = await supabase.from('topics').insert(extRows);
      if (error && (error.code === '42703' || error.code === 'PGRST204')) {
        const legacyRows = topicSpecs.map((t) =>
          buildTopicPayload(t, createdUnit.id, { extendedSchema: false })
        );
        const { error: legErr } = await supabase.from('topics').insert(legacyRows);
        if (legErr) throwServiceError(legErr, 'Failed to add topics for new unit.');
      } else if (error) {
        throwServiceError(error, 'Failed to add topics for new unit.');
      }
      topicsAdded += topicSpecs.length;
    }
  }

  // Build unit lookup for matched units
  const unitByTitle = new Map();
  for (const mu of diff.modifiedUnits || []) {
    if (mu.existingUnit?.id) {
      unitByTitle.set(mu.newUnit?.title, mu.existingUnit.id);
      unitByTitle.set(mu.existingUnit.title, mu.existingUnit.id);
    }
  }
  for (const eu of subject.units || []) {
    if (!unitByTitle.has(eu.title)) unitByTitle.set(eu.title, eu.id);
  }

  // 2. Apply approved topic-level changes
  for (let i = 0; i < (diff.topicChanges || []).length; i += 1) {
    if (!approvals[`topic-${i}`]) continue;
    const tc = diff.topicChanges[i];

    if (tc.changeType === 'added') {
      const targetUnitId = unitByTitle.get(tc.unitTitle) || subject.units?.[0]?.id;
      if (!targetUnitId) continue;

      const extRow = buildTopicPayload(tc.incoming, targetUnitId, {
        documentRecordId,
        extendedSchema: true,
      });
      const { error } = await supabase.from('topics').insert([extRow]);
      if (error && (error.code === '42703' || error.code === 'PGRST204')) {
        const legRow = buildTopicPayload(tc.incoming, targetUnitId, {
          extendedSchema: false,
        });
        const { error: legErr } = await supabase.from('topics').insert([legRow]);
        if (legErr) throwServiceError(legErr, 'Failed to insert new topic.');
      } else if (error) {
        throwServiceError(error, 'Failed to insert new topic.');
      }
      topicsAdded += 1;
    } else if (tc.changeType === 'renamed' && tc.existing?.id) {
      const updates = { title: String(tc.incoming.title || tc.existing.title).trim().slice(0, 200) };
      if (tc.incoming.difficulty) updates.difficulty = tc.incoming.difficulty;
      if (tc.incoming.estimated_minutes) {
        updates.estimated_duration = Math.min(600, Math.max(5, Math.round(Number(tc.incoming.estimated_minutes))));
      }
      const { error } = await supabase
        .from('topics')
        .update(updates)
        .eq('id', tc.existing.id);
      if (error) throwServiceError(error, 'Failed to rename topic.');
      topicsUpdated += 1;
    } else if (tc.changeType === 'modified' && tc.existing?.id) {
      const updates = {};
      if (tc.incoming.difficulty) updates.difficulty = tc.incoming.difficulty;
      if (tc.incoming.estimated_minutes) {
        updates.estimated_duration = Math.min(600, Math.max(5, Math.round(Number(tc.incoming.estimated_minutes))));
      }
      if (Object.keys(updates).length > 0) {
        const { error } = await supabase
          .from('topics')
          .update(updates)
          .eq('id', tc.existing.id);
        if (error) throwServiceError(error, 'Failed to update topic metadata.');
        topicsUpdated += 1;
      }
    } else if (tc.changeType === 'removed' && tc.existing?.id) {
      if (tc.hasStudyHistory) {
        // Non-destructive preservation: keep completed/studied topic and annotate notes
        const existingNotes = String(tc.existing.notes || '').trim();
        const tag = '[Archived from updated syllabus]';
        const nextNotes = existingNotes.includes(tag)
          ? existingNotes
          : [tag, existingNotes].filter(Boolean).join(' ').slice(0, 1000);
        const { error } = await supabase
          .from('topics')
          .update({ notes: nextNotes })
          .eq('id', tc.existing.id);
        if (!error) topicsArchived += 1;
      } else {
        const { error } = await supabase
          .from('topics')
          .delete()
          .eq('id', tc.existing.id);
        if (!error) topicsRemoved += 1;
      }
    }
  }

  // 3. Handle approved removed units safely (only delete when all topics have no history)
  for (let i = 0; i < (diff.removedUnits || []).length; i += 1) {
    if (!approvals[`remove-unit-${i}`]) continue;
    const unit = diff.removedUnits[i];
    const hasHistory = (unit.topics || []).some(
      (t) =>
        t.status === 'Completed' ||
        t.status === 'In Progress' ||
        Boolean(t.completed_at) ||
        Boolean(t.last_revised_at)
    );
    if (hasHistory) {
      // Preserve unit and its study records; rename title if not already marked
      const nextTitle = unit.title.includes('(Archived)')
        ? unit.title
        : `${unit.title} (Archived)`.slice(0, 160);
      await supabase.from('units').update({ title: nextTitle }).eq('id', unit.id);
      topicsArchived += (unit.topics || []).length;
    } else {
      await supabase.from('units').delete().eq('id', unit.id);
      topicsRemoved += (unit.topics || []).length;
    }
  }

  if (documentRecordId) {
    await updateAcademicDocumentResult(documentRecordId, userId, {
      status: 'applied',
      subjectId: subject.id,
    });
  }

  return {
    unitsAdded,
    topicsAdded,
    topicsUpdated,
    topicsArchived,
    topicsRemoved,
  };
}
