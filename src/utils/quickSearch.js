import { ROUTES } from '@/lib/constants';

/**
 * Builds searchable command palette entries from navigation pages,
 * subjects, exams, and incomplete tasks.
 */
export function buildQuickSearchItems({
  navGroups = [],
  subjects = [],
  exams = [],
  tasks = [],
  topics = [],
  documents = [],
}) {
  const items = [];

  for (const group of navGroups) {
    for (const nav of group.items || []) {
      items.push({
        id: `page:${nav.to}`,
        kind: 'Page',
        title: nav.label,
        subtitle: nav.description || group.label,
        to: nav.to,
        icon: nav.icon || null,
        keywords: `${group.label} ${nav.label} ${nav.description || ''}`,
      });
    }
  }

  for (const subject of subjects) {
    if (!subject?.id || !subject?.name) continue;
    const details = [subject.subject_code, subject.semester]
      .filter(Boolean)
      .join(' • ');
    items.push({
      id: `subject:${subject.id}`,
      kind: 'Subject',
      title: subject.name,
      subtitle: details || 'Open subject workspace',
      to: `${ROUTES.SUBJECTS}/${subject.id}`,
      color: subject.color || null,
      keywords: `${subject.name} ${subject.subject_code || ''} ${subject.semester || ''}`,
    });
  }

  for (const exam of exams) {
    if (!exam?.id || !exam?.exam_name) continue;
    const details = [exam.exam_type, exam.exam_date].filter(Boolean).join(' • ');
    items.push({
      id: `exam:${exam.id}`,
      kind: 'Exam',
      title: exam.exam_name,
      subtitle: details || 'Upcoming exam',
      to: ROUTES.EXAMS,
      keywords: `${exam.exam_name} ${exam.exam_type || ''} ${exam.exam_date || ''}`,
    });
  }

  for (const task of tasks) {
    if (!task?.id || !task?.title || task.status === 'Completed') continue;
    const details = [
      task.priority ? `${task.priority} priority` : null,
      task.status,
      task.due_date ? `Due ${task.due_date}` : null,
    ]
      .filter(Boolean)
      .join(' • ');
    items.push({
      id: `task:${task.id}`,
      kind: 'Task',
      title: task.title,
      subtitle: details || 'Active task',
      to: ROUTES.TASKS,
      keywords: `${task.title} ${task.priority || ''} ${task.status || ''} ${task.due_date || ''}`,
    });
  }

  for (const topic of topics) {
    if (!topic?.id || !topic?.title || !topic?.subjectId) continue;
    items.push({
      id: `topic:${topic.id}`,
      kind: 'Topic',
      title: topic.title,
      subtitle: `${topic.subjectName || 'Subject'} • ${topic.status || 'Topic'}`,
      to: `${ROUTES.SUBJECTS}/${topic.subjectId}`,
      keywords: `${topic.title} ${topic.subjectName || ''} ${topic.status || ''}`,
    });
  }

  for (const doc of documents) {
    if (!doc?.id || !doc?.file_name) continue;
    items.push({
      id: `document:${doc.id}`,
      kind: 'Document',
      title: doc.file_name,
      subtitle: `${doc.document_kind || 'Document'} in Library`,
      to: ROUTES.DOCUMENTS,
      keywords: `${doc.file_name} ${doc.document_kind || ''}`,
    });
  }

  return items;
}

/**
 * Filters and ranks quick-search items by query relevance.
 */
export function filterQuickSearchItems(items = [], query = '', limit = 16) {
  const normalized = String(query || '').trim().toLowerCase();
  if (!normalized) {
    return items.slice(0, limit);
  }

  const scored = [];
  for (const item of items) {
    const title = String(item.title || '').toLowerCase();
    const subtitle = String(item.subtitle || '').toLowerCase();
    const kind = String(item.kind || '').toLowerCase();
    const keywords = String(item.keywords || '').toLowerCase();

    let score = 0;
    if (title === normalized) score = 100;
    else if (title.startsWith(normalized)) score = 80;
    else if (title.includes(` ${normalized}`)) score = 65;
    else if (title.includes(normalized)) score = 50;
    else if (subtitle.includes(normalized) || kind.includes(normalized)) score = 30;
    else if (keywords.includes(normalized)) score = 15;

    if (score > 0) {
      scored.push({ item, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((entry) => entry.item);
}
