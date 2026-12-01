import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, CalendarClock, Clock, Sparkles } from 'lucide-react';
import { Badge, Button, EmptyState, Modal } from '@/components/common';
import { useToast } from '@/hooks/useToast';
import { applyRebalancedSessions } from '@/services/plannerService';
import { toLocalDateString } from '@/utils/dateUtils';
import { getPriorityBadgeVariant } from '@/utils/priorityEngine';
import { planMissedSessionRebalance } from '@/utils/studyBudget';

export function AutoRebalanceModal({
  isOpen,
  onClose,
  userId,
  missedSessions = [],
  existingSessions = [],
  exams = [],
  subjects = [],
  budgetPrefs,
  onApplied,
}) {
  const toast = useToast();
  const [excludedIds, setExcludedIds] = useState(new Set());
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setExcludedIds(new Set());
    }
  }, [isOpen]);

  const plan = useMemo(
    () =>
      planMissedSessionRebalance({
        missedSessions,
        existingSessions,
        exams,
        subjects,
        budgetPrefs,
        startDateStr: toLocalDateString(new Date()),
        horizonDays: 7,
      }),
    [missedSessions, existingSessions, exams, subjects, budgetPrefs]
  );

  const selectedProposals = useMemo(
    () => plan.proposals.filter((p) => !excludedIds.has(p.sessionId)),
    [plan.proposals, excludedIds]
  );

  const toggleProposal = (sessionId) => {
    setExcludedIds((prev) => {
      const next = new Set(prev);
      if (next.has(sessionId)) next.delete(sessionId);
      else next.add(sessionId);
      return next;
    });
  };

  const handleApply = async () => {
    if (selectedProposals.length === 0) return;
    setSaving(true);
    try {
      await applyRebalancedSessions(userId, selectedProposals);
      toast.success(
        'Missed sessions rebalanced',
        `Moved ${selectedProposals.length} session${
          selectedProposals.length > 1 ? 's' : ''
        } into open slots this week.`
      );
      onApplied?.();
      onClose();
    } catch (err) {
      toast.error(
        'Rebalance failed',
        err?.message || 'Could not reschedule sessions.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title="Auto-Adjust Missed Sessions"
      description="Distributes overdue study blocks across the next 7 days without exceeding your daily study budget or passing upcoming exams."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            variant="accent"
            leftIcon={CalendarClock}
            isLoading={saving}
            disabled={selectedProposals.length === 0}
            onClick={handleApply}
          >
            Apply {selectedProposals.length} Reschedule
            {selectedProposals.length === 1 ? '' : 's'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {plan.unplaced.length > 0 && (
          <div className="rounded-xl border border-warning-border bg-warning-soft/50 px-3.5 py-2.5 text-xs text-primary">
            {plan.unplaced.length} missed session
            {plan.unplaced.length > 1 ? 's' : ''} could not fit inside your{' '}
            {budgetPrefs?.maxDailyMinutes || 240}m daily cap this week. Raise your daily cap in Settings or schedule manually.
          </div>
        )}

        {plan.proposals.length === 0 ? (
          <EmptyState
            icon={Sparkles}
            title="No automatic slots available within budget"
            description="Every day in the next week is already at max capacity. Raise your daily budget or manually pick dates."
          />
        ) : (
          <div className="space-y-2.5">
            {plan.proposals.map((item) => {
              const checked = !excludedIds.has(item.sessionId);
              return (
                <label
                  key={item.sessionId}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors select-none ${
                    checked
                      ? 'border-border-strong bg-surface'
                      : 'border-border bg-bg/60 opacity-60'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleProposal(item.sessionId)}
                    className="mt-1 h-4 w-4 rounded border-border-strong text-accent focus:ring-2 focus:ring-accent"
                  />

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          style={{ backgroundColor: item.subjectColor }}
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                        />
                        <p className="truncate text-sm font-semibold text-primary">
                          {item.subjectName}: {item.notes}
                        </p>
                      </div>
                      <Badge
                        variant={getPriorityBadgeVariant(item.priority)}
                        size="sm"
                      >
                        {item.priority}
                      </Badge>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-text-secondary">
                      <span className="line-through text-text-muted">
                        {item.originalDate}
                      </span>
                      <ArrowRight className="h-3 w-3 text-accent" />
                      <span className="inline-flex items-center gap-1 font-semibold text-primary tabular-nums">
                        <Clock className="h-3.5 w-3.5 text-accent" />
                        {item.newDate} at {item.newStartTime} ({item.duration}m)
                      </span>
                    </div>
                    <p className="text-[11px] text-text-muted">{item.reason}</p>
                  </div>
                </label>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
}
