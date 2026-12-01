import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Archive,
  ArchiveRestore,
  ArrowRight,
  Calendar,
  Clock,
  Copy,
  Edit3,
  MoreVertical,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Dropdown,
  ProgressBar,
} from '@/components/common';
import { formatCountdown } from '@/utils/dateUtils';
import { getPriorityBadgeVariant } from '@/utils/priorityEngine';

export function SubjectCard({
  subject,
  onEdit,
  onDuplicate,
  onToggleArchive,
  onDelete,
  index = 0,
}) {
  const countdownText = formatCountdown(subject.daysRemaining);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, delay: index * 0.03 }}
    >
      <Card interactive padding="none" className="flex h-full flex-col overflow-hidden border-border/80">
        {/* Top Color Accent Strip */}
        <div
          style={{ backgroundColor: subject.color || '#4F46E5' }}
          className="h-1.5 w-full"
        />

        <div className="flex flex-1 flex-col p-4 sm:p-4.5">
          {/* Header */}
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                {subject.subject_code && (
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wide text-text-muted">
                    {subject.subject_code}
                  </span>
                )}
                {subject.semester && (
                  <span className="text-[11px] text-text-muted">
                    · {subject.semester}
                  </span>
                )}
              </div>
              <Link
                to={`/subjects/${subject.id}`}
                className="mt-1 block line-clamp-2 min-h-[2.6rem] font-display text-[17px] font-bold leading-snug text-primary transition-colors hover:text-accent sm:text-lg"
              >
                {subject.name}
              </Link>
            </div>

            <Dropdown
              align="right"
              trigger={
                <button
                  type="button"
                  aria-label={`Actions for ${subject.name}`}
                  className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-bg-subtle hover:text-primary"
                >
                  <MoreVertical className="h-4 w-4" />
                </button>
              }
              items={[
                {
                  label: 'Edit Subject',
                  icon: Edit3,
                  onClick: () => onEdit?.(subject),
                },
                {
                  label: 'Duplicate Structure',
                  icon: Copy,
                  onClick: () => onDuplicate?.(subject),
                },
                {
                  label: subject.is_archived ? 'Restore Subject' : 'Archive Subject',
                  icon: subject.is_archived ? ArchiveRestore : Archive,
                  onClick: () => onToggleArchive?.(subject),
                },
                { divider: true },
                {
                  label: 'Delete Subject',
                  icon: Trash2,
                  danger: true,
                  onClick: () => onDelete?.(subject),
                },
              ]}
            />
          </div>

          {/* Badges */}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {subject.is_archived && (
              <Badge variant="neutral" size="sm">
                Archived
              </Badge>
            )}
            <Badge
              variant={getPriorityBadgeVariant(subject.priority?.level)}
              size="sm"
              dot
            >
              {subject.priority?.level || 'Medium'} Priority
            </Badge>
            <Badge variant="neutral" size="sm">
              {subject.difficulty}
            </Badge>
          </div>

          <p className="mt-2 text-[11px] text-text-muted">
            Confidence: <span className="font-semibold text-text-secondary">{subject.confidence_level}/5</span>
          </p>

          {/* Progress */}
          <div className="mt-3 rounded-xl bg-bg-subtle/40 px-3 py-3">
            <ProgressBar
              label="Syllabus progress"
              value={subject.completionPercentage}
              customColor={subject.color}
              showPercentage
              size="sm"
            />
          </div>

          {/* Topic Breakdown Grid */}
          <div className="mt-3 grid grid-cols-3 gap-1.5 text-center">
            <div>
              <p className="tabular-nums font-display text-sm font-bold text-success">
                {subject.completedTopics}
              </p>
              <p className="text-[11px] text-text-muted">Completed</p>
            </div>
            <div className="border-x border-border/70">
              <p className="tabular-nums font-display text-sm font-bold text-primary">
                {subject.pendingTopics}
              </p>
              <p className="text-[11px] text-text-muted">Pending</p>
            </div>
            <div>
              <p className="tabular-nums font-display text-sm font-bold text-warning">
                {subject.revisionTopics}
              </p>
              <p className="text-[11px] text-text-muted">Revision</p>
            </div>
          </div>

          {/* Footer Metadata */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3 text-xs text-text-secondary">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-text-muted" />
              <span className="tabular-nums font-medium">
                {subject.totalStudyHours} hrs
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-text-muted" />
              <span>
                {subject.effectiveExamDate ? countdownText : 'No exam date'}
              </span>
            </span>
          </div>

          <div className="mt-auto pt-3">
            <Link to={`/subjects/${subject.id}`} className="group/link">
              <Button
                variant="outline"
                size="sm"
                fullWidth
                rightIcon={ArrowRight}
                className="justify-between group-hover/link:border-accent-border group-hover/link:text-accent"
              >
                Open course
              </Button>
            </Link>
          </div>
        </div>
      </Card>
    </motion.div>
  );
}
