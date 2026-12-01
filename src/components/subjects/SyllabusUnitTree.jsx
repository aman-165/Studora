import { useState } from 'react';
import {
  BookMarked,
  Brain,
  CheckCircle2,
  Circle,
  Clock,
  Edit3,
  FolderPlus,
  GitBranch,
  HelpCircle,
  ListChecks,
  Plus,
  RotateCcw,
  StickyNote,
  Target,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  ConfirmDialog,
  EmptyState,
  ProgressBar,
} from '@/components/common';
import { BulkImportSyllabusModal } from '@/components/subjects/BulkImportSyllabusModal';
import { GenerateTopicTasksModal } from '@/components/subjects/GenerateTopicTasksModal';
import { QuizRunnerModal } from '@/components/subjects/QuizRunnerModal';
import { TopicMaterialsModal } from '@/components/subjects/TopicMaterialsModal';
import { TopicRecallModal } from '@/components/subjects/TopicRecallModal';
import {
  TopicFormModal,
  UnitFormModal,
} from '@/components/subjects/UnitTopicModal';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { deleteTopic, deleteUnit, updateTopic } from '@/services/subjectService';
import { cn } from '@/utils/cn';

function getTopicStatusBadge(status) {
  switch (status) {
    case 'Completed':
      return 'success';
    case 'Needs Revision':
      return 'warning';
    case 'In Progress':
      return 'accent';
    default:
      return 'neutral';
  }
}

export function SyllabusUnitTree({ subject, onRefresh }) {
  const { user } = useAuth();
  const toast = useToast();

  const [unitModal, setUnitModal] = useState({ open: false, unit: null });
  const [topicModal, setTopicModal] = useState({
    open: false,
    unitId: null,
    topic: null,
    parentTopic: null,
  });
  const [taskGenModal, setTaskGenModal] = useState({
    open: false,
    scopeTitle: '',
    topics: [],
  });
  const [recallTopic, setRecallTopic] = useState(null);
  const [materialsTopic, setMaterialsTopic] = useState(null);
  const [quizTarget, setQuizTarget] = useState(null); // { scopeType, unit, topic }
  const [bulkImportOpen, setBulkImportOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null); // { type: 'unit'|'topic', item }
  const [busyId, setBusyId] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const units = subject?.units || [];
  const nextUnitNumber =
    units.length > 0
      ? Math.max(...units.map((u) => Number(u.unit_number || 0))) + 1
      : 1;

  const handleQuickTopicStatus = async (topic, nextStatus) => {
    setBusyId(topic.id);
    try {
      await updateTopic(topic.id, { status: nextStatus });
      toast.success(
        `Marked "${nextStatus}"`,
        topic.title
      );
      await onRefresh?.();
    } catch (err) {
      toast.error('Update failed', err?.message || 'Could not update topic.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      if (confirmDelete.type === 'unit') {
        await deleteUnit(confirmDelete.item.id);
        toast.success('Unit deleted', confirmDelete.item.title);
      } else {
        await deleteTopic(confirmDelete.item.id);
        toast.success('Topic deleted', confirmDelete.item.title);
      }
      setConfirmDelete(null);
      await onRefresh?.();
    } catch (err) {
      toast.error('Delete failed', err?.message || 'Please try again.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-lg font-bold text-primary">
            Units &amp; Topics
          </h2>
          <p className="text-xs text-text-secondary sm:text-sm">
            Track topic mastery, add study notes, and flag weak chapters for revision.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            leftIcon={Upload}
            onClick={() => setBulkImportOpen(true)}
          >
            Bulk Import
          </Button>
          <Button
            variant="accent"
            size="sm"
            leftIcon={FolderPlus}
            onClick={() => setUnitModal({ open: true, unit: null })}
          >
            Add Unit
          </Button>
        </div>
      </div>

      {/* Units List */}
      {units.length === 0 ? (
        <EmptyState
          icon={BookMarked}
          title="No syllabus units yet"
          description="Break this subject into units (e.g. Unit 1: Introduction) and add topics inside each unit."
          actionLabel="Add First Unit"
          onAction={() => setUnitModal({ open: true, unit: null })}
        />
      ) : (
        <div className="space-y-4">
          {units.map((unit) => (
            <Card key={unit.id} padding="compact">
              <CardHeader
                className="pb-3"
                action={
                  <div className="flex flex-wrap items-center gap-1.5">
                    {unit.topics.length > 0 && (
                      <>
                        <Button
                          variant="outline"
                          size="sm"
                          leftIcon={HelpCircle}
                          onClick={() =>
                            setQuizTarget({
                              scopeType: 'unit',
                              unit,
                              topic: null,
                            })
                          }
                        >
                          Quiz
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          leftIcon={ListChecks}
                          onClick={() =>
                            setTaskGenModal({
                              open: true,
                              scopeTitle: `Unit ${unit.unit_number}: ${unit.title}`,
                              topics: unit.topics,
                            })
                          }
                        >
                          Generate Tasks
                        </Button>
                      </>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      leftIcon={Plus}
                      onClick={() =>
                        setTopicModal({
                          open: true,
                          unitId: unit.id,
                          topic: null,
                          parentTopic: null,
                        })
                      }
                    >
                      Add Topic
                    </Button>
                    <button
                      type="button"
                      onClick={() => setUnitModal({ open: true, unit })}
                      aria-label={`Edit ${unit.title}`}
                      className="rounded-lg p-2 text-text-muted transition-colors hover:bg-bg-subtle hover:text-primary"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmDelete({ type: 'unit', item: unit })
                      }
                      aria-label={`Delete ${unit.title}`}
                      className="rounded-lg p-2 text-text-muted transition-colors hover:bg-danger-soft hover:text-danger"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                }
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="primary" size="sm">
                    Unit {unit.unit_number}
                  </Badge>
                  <h3 className="font-display text-base font-semibold text-primary">
                    {unit.title}
                  </h3>
                </div>
                <div className="pt-2">
                  <ProgressBar
                    label={`${unit.completedTopics} of ${unit.totalTopics} topics completed`}
                    value={unit.completionPercentage}
                    customColor={subject.color}
                    showPercentage
                    size="sm"
                  />
                </div>
              </CardHeader>

              <CardContent>
                {unit.topics.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border bg-bg/60 px-4 py-5 text-center">
                    <p className="text-xs text-text-secondary">
                      No topics in this unit yet.
                    </p>
                    <Button
                      variant="ghost"
                      size="sm"
                      leftIcon={Plus}
                      onClick={() =>
                        setTopicModal({
                          open: true,
                          unitId: unit.id,
                          topic: null,
                        })
                      }
                      className="mt-2"
                    >
                      Add Topic to Unit {unit.unit_number}
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {unit.topics.map((topic) => {
                      const isCompleted = topic.status === 'Completed';
                      const isRevision = topic.status === 'Needs Revision';
                      const isBusy = busyId === topic.id;

                      return (
                        <div
                          key={topic.id}
                          className={cn(
                            'flex flex-col gap-3 rounded-xl border border-border p-3 transition-colors sm:flex-row sm:items-center sm:justify-between',
                            isCompleted
                              ? 'bg-bg/70'
                              : isRevision
                                ? 'border-warning-border bg-warning-soft/30'
                                : 'bg-surface hover:bg-bg/40'
                          )}
                        >
                          <div className="flex min-w-0 items-start gap-3">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                handleQuickTopicStatus(
                                  topic,
                                  isCompleted ? 'Not Started' : 'Completed'
                                )
                              }
                              aria-label={
                                isCompleted
                                  ? `Mark ${topic.title} incomplete`
                                  : `Mark ${topic.title} complete`
                              }
                              className="mt-0.5 shrink-0 cursor-pointer text-text-muted transition-colors hover:text-success disabled:opacity-50"
                            >
                              {isCompleted ? (
                                <CheckCircle2 className="h-5 w-5 text-success" />
                              ) : (
                                <Circle className="h-5 w-5" />
                              )}
                            </button>

                            <div className="min-w-0 space-y-1">
                              <p
                                className={cn(
                                  'text-sm font-semibold',
                                  isCompleted
                                    ? 'text-text-muted line-through'
                                    : 'text-primary'
                                )}
                              >
                                {topic.title}
                              </p>

                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                <Badge
                                  variant={getTopicStatusBadge(topic.status)}
                                  size="sm"
                                >
                                  {topic.status}
                                </Badge>
                                {topic.mastery && topic.mastery.tier !== 'Not Started' && (
                                  <Badge
                                    variant={topic.mastery.badgeVariant}
                                    size="sm"
                                  >
                                    Mastery: {topic.mastery.tier}
                                  </Badge>
                                )}
                                <Badge variant="neutral" size="sm">
                                  {topic.difficulty}
                                </Badge>
                                {topic.topic_type && topic.topic_type !== 'Theory' && (
                                  <Badge variant="accent" size="sm">
                                    {topic.topic_type}
                                  </Badge>
                                )}
                                {topic.importance === 'High Yield' && (
                                  <Badge variant="warning" size="sm">
                                    High Yield
                                  </Badge>
                                )}
                                {(topic.provenance === 'extracted' ||
                                  topic.provenance === 'inferred') && (
                                  <Badge variant="neutral" size="sm">
                                    {topic.provenance}
                                  </Badge>
                                )}
                                {topic.confidence_rating && (
                                  <Badge variant="neutral" size="sm">
                                    Conf {topic.confidence_rating}/5
                                  </Badge>
                                )}
                                <span className="inline-flex items-center gap-1 tabular-nums text-text-muted">
                                  <Clock className="h-3 w-3" />
                                  {topic.estimated_duration}m
                                </span>
                                {(topic.revision_stage > 0 ||
                                  topic.next_revision_date) && (
                                  <Badge variant="accent" size="sm">
                                    Rev {topic.revision_stage || 0}/4
                                    {topic.next_revision_date
                                      ? ` · Due ${topic.next_revision_date}`
                                      : ''}
                                  </Badge>
                                )}
                                {topic.mastery?.isDecaying && (
                                  <Badge variant="warning" size="sm">
                                    Review Risk: {topic.mastery.decayReason}
                                  </Badge>
                                )}
                              </div>

                              {topic.description && (
                                <p className="pt-0.5 text-xs leading-relaxed text-text-secondary">
                                  {topic.description}
                                </p>
                              )}

                              {Array.isArray(topic.prerequisites) &&
                                topic.prerequisites.length > 0 && (
                                  <p className="pt-0.5 text-[11px] text-text-muted">
                                    <strong>Prerequisites:</strong>{' '}
                                    {topic.prerequisites.join(', ')}
                                  </p>
                                )}

                              {Array.isArray(topic.learning_objectives) &&
                                topic.learning_objectives.length > 0 && (
                                  <div className="space-y-0.5 pt-1 text-[11px] text-text-secondary">
                                    <p className="inline-flex items-center gap-1 font-semibold text-primary">
                                      <Target className="h-3 w-3 text-accent" />
                                      Learning Objectives
                                    </p>
                                    <ul className="list-disc space-y-0.5 pl-4">
                                      {topic.learning_objectives.slice(0, 4).map((obj, idx) => (
                                        <li key={idx}>{obj}</li>
                                      ))}
                                    </ul>
                                  </div>
                                )}

                              {topic.notes && (
                                <p className="flex items-start gap-1.5 pt-0.5 text-xs text-text-secondary">
                                  <StickyNote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-text-muted" />
                                  <span>{topic.notes}</span>
                                </p>
                              )}

                              {/* Nested Subtopics Hierarchy */}
                              {Array.isArray(topic.subtopics) &&
                                topic.subtopics.length > 0 && (
                                  <div className="mt-2 space-y-1.5 border-l-2 border-border pl-3">
                                    <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-text-muted">
                                      <GitBranch className="h-3 w-3" />
                                      Subtopics ({topic.subtopics.filter((s) => s.status === 'Completed').length}/{topic.subtopics.length})
                                    </p>
                                    {topic.subtopics.map((sub) => {
                                      const subDone = sub.status === 'Completed';
                                      return (
                                        <div
                                          key={sub.id}
                                          className="flex items-center justify-between gap-2 rounded-lg border border-border/70 bg-bg/50 px-2.5 py-1.5 text-xs"
                                        >
                                          <div className="flex min-w-0 items-center gap-2">
                                            <button
                                              type="button"
                                              disabled={busyId === sub.id}
                                              onClick={() =>
                                                handleQuickTopicStatus(
                                                  sub,
                                                  subDone ? 'Not Started' : 'Completed'
                                                )
                                              }
                                              aria-label={
                                                subDone
                                                  ? `Mark ${sub.title} incomplete`
                                                  : `Mark ${sub.title} complete`
                                              }
                                              className="shrink-0 cursor-pointer text-text-muted hover:text-success"
                                            >
                                              {subDone ? (
                                                <CheckCircle2 className="h-4 w-4 text-success" />
                                              ) : (
                                                <Circle className="h-4 w-4" />
                                              )}
                                            </button>
                                            <span
                                              className={cn(
                                                'truncate font-medium',
                                                subDone
                                                  ? 'text-text-muted line-through'
                                                  : 'text-primary'
                                              )}
                                            >
                                              {sub.title}
                                            </span>
                                          </div>
                                          <div className="flex shrink-0 items-center gap-1">
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setTopicModal({
                                                  open: true,
                                                  unitId: unit.id,
                                                  topic: sub,
                                                  parentTopic: topic,
                                                })
                                              }
                                              aria-label={`Edit ${sub.title}`}
                                              className="rounded p-1 text-text-muted hover:text-primary"
                                            >
                                              <Edit3 className="h-3.5 w-3.5" />
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setConfirmDelete({ type: 'topic', item: sub })
                                              }
                                              aria-label={`Delete ${sub.title}`}
                                              className="rounded p-1 text-text-muted hover:text-danger"
                                            >
                                              <Trash2 className="h-3.5 w-3.5" />
                                            </button>
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                            </div>
                          </div>

                          {/* Topic Actions */}
                          <div className="flex shrink-0 flex-wrap items-center gap-1.5 self-end sm:self-center">
                            <Button
                              variant="ghost"
                              size="sm"
                              leftIcon={Plus}
                              onClick={() =>
                                setTopicModal({
                                  open: true,
                                  unitId: unit.id,
                                  topic: null,
                                  parentTopic: topic,
                                })
                              }
                            >
                              Subtopic
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              leftIcon={ListChecks}
                              onClick={() =>
                                setTaskGenModal({
                                  open: true,
                                  scopeTitle: topic.title,
                                  topics: [topic],
                                })
                              }
                            >
                              Tasks
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              leftIcon={HelpCircle}
                              onClick={() =>
                                setQuizTarget({
                                  scopeType: 'topic',
                                  unit,
                                  topic,
                                })
                              }
                            >
                              Quiz
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              leftIcon={StickyNote}
                              onClick={() => setMaterialsTopic(topic)}
                            >
                              Notes
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              leftIcon={Brain}
                              onClick={() => setRecallTopic(topic)}
                            >
                              Recall
                            </Button>
                            <Button
                              variant={isRevision ? 'secondary' : 'outline'}
                              size="sm"
                              leftIcon={RotateCcw}
                              disabled={isBusy}
                              onClick={() =>
                                handleQuickTopicStatus(
                                  topic,
                                  isRevision ? 'In Progress' : 'Needs Revision'
                                )
                              }
                            >
                              {isRevision ? 'Unflag' : 'Revise'}
                            </Button>
                            <button
                              type="button"
                              onClick={() =>
                                setTopicModal({
                                  open: true,
                                  unitId: unit.id,
                                  topic,
                                })
                              }
                              aria-label={`Edit ${topic.title}`}
                              className="rounded-lg p-2 text-text-muted transition-colors hover:bg-bg-subtle hover:text-primary"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDelete({ type: 'topic', item: topic })
                              }
                              aria-label={`Delete ${topic.title}`}
                              className="rounded-lg p-2 text-text-muted transition-colors hover:bg-danger-soft hover:text-danger"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Unit Modal */}
      <UnitFormModal
        isOpen={unitModal.open}
        onClose={() => setUnitModal({ open: false, unit: null })}
        subjectId={subject.id}
        unit={unitModal.unit}
        nextUnitNumber={nextUnitNumber}
        onSaved={onRefresh}
      />

      {/* Topic / Subtopic Modal */}
      <TopicFormModal
        isOpen={topicModal.open}
        onClose={() =>
          setTopicModal({
            open: false,
            unitId: null,
            topic: null,
            parentTopic: null,
          })
        }
        unitId={topicModal.unitId}
        topic={topicModal.topic}
        parentTopic={topicModal.parentTopic}
        onSaved={onRefresh}
      />

      {/* Generate Study Tasks Modal */}
      <GenerateTopicTasksModal
        isOpen={taskGenModal.open}
        onClose={() =>
          setTaskGenModal({ open: false, scopeTitle: '', topics: [] })
        }
        userId={user?.id}
        subjectId={subject.id}
        scopeTitle={taskGenModal.scopeTitle}
        topics={taskGenModal.topics}
        defaultDueDate={subject.effectiveExamDate || subject.exam_date || ''}
      />

      {/* Adaptive Quiz Runner Modal */}
      <QuizRunnerModal
        isOpen={Boolean(quizTarget)}
        onClose={() => setQuizTarget(null)}
        subject={subject}
        unit={quizTarget?.unit || null}
        topic={quizTarget?.topic || null}
        initialScopeType={quizTarget?.scopeType || 'topic'}
        onCompleted={onRefresh}
      />

      {/* Topic Notes & Study Materials Modal */}
      <TopicMaterialsModal
        isOpen={Boolean(materialsTopic)}
        onClose={() => setMaterialsTopic(null)}
        subjectId={subject.id}
        subjectName={subject.name}
        topic={materialsTopic}
      />

      {/* Active Recall & Question Bank Modal */}
      <TopicRecallModal
        isOpen={Boolean(recallTopic)}
        onClose={() => setRecallTopic(null)}
        subjectId={subject.id}
        examDate={subject.effectiveExamDate || subject.exam_date || null}
        topic={recallTopic}
        onCompleted={onRefresh}
      />

      {/* Bulk Syllabus Import Modal */}
      <BulkImportSyllabusModal
        isOpen={bulkImportOpen}
        onClose={() => setBulkImportOpen(false)}
        subjectId={subject.id}
        existingUnits={units}
        nextUnitNumber={nextUnitNumber}
        onImported={onRefresh}
      />

      {/* Confirm Delete Unit / Topic */}
      <ConfirmDialog
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={handleConfirmDelete}
        isLoading={deleting}
        title={
          confirmDelete?.type === 'unit'
            ? 'Delete syllabus unit?'
            : 'Delete topic?'
        }
        description={
          confirmDelete?.type === 'unit'
            ? `Deleting "${confirmDelete?.item?.title}" will also remove all topics inside it.`
            : `Are you sure you want to delete "${confirmDelete?.item?.title}"?`
        }
        confirmLabel="Delete"
      />
    </div>
  );
}
