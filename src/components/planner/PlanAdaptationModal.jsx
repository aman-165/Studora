import { useEffect, useState } from 'react';
import { AlertTriangle, CalendarCheck2, Clock, Sparkles } from 'lucide-react';
import { Badge, Button, Modal } from '@/components/common';
import { useToast } from '@/hooks/useToast';
import { applyApprovedPlanAdaptations } from '@/services/ai/planAdaptationService';
import { getPriorityBadgeVariant } from '@/utils/priorityEngine';

export function PlanAdaptationModal({
  isOpen,
  onClose,
  userId,
  proposal,
  onApplied,
}) {
  const toast = useToast();
  const [changes, setChanges] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen || !proposal) return;
    setChanges(proposal.proposedChanges || []);
    setSaving(false);
  }, [isOpen, proposal]);

  const toggleChange = (tempId) => {
    setChanges((prev) =>
      prev.map((c) =>
        c.tempId === tempId ? { ...c, selected: c.selected === false } : c
      )
    );
  };

  const selectedCount = changes.filter((c) => c.selected !== false).length;

  const handleApply = async () => {
    setSaving(true);
    try {
      const res = await applyApprovedPlanAdaptations(userId, changes);
      toast.success(
        'Study plan updated',
        `Rescheduled ${res.rescheduledCount} session(s) and added ${res.insertedCount} catch-up block(s).`
      );
      onApplied?.();
      onClose();
    } catch (err) {
      toast.error('Could not apply updates', err?.message || 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={saving ? undefined : onClose}
      size="lg"
      title="Proposed Study Plan Adaptation"
      description="Review detected triggers and approve which schedule updates should be applied. Existing sessions are preserved unless explicitly approved."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Keep Current Plan
          </Button>
          <Button
            variant="accent"
            leftIcon={CalendarCheck2}
            isLoading={saving}
            disabled={selectedCount === 0}
            onClick={handleApply}
          >
            Approve &amp; Apply ({selectedCount})
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {proposal?.triggers?.length > 0 && (
          <div className="rounded-xl border border-warning-border bg-warning-soft/35 p-3 text-xs text-primary space-y-1">
            <p className="inline-flex items-center gap-1.5 font-semibold">
              <AlertTriangle className="h-3.5 w-3.5 text-warning" />
              Adaptation Triggers Detected
            </p>
            <ul className="list-disc pl-5 text-text-secondary">
              {proposal.triggers.map((t, idx) => (
                <li key={idx}>{t}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="max-h-80 space-y-2.5 overflow-y-auto pr-1">
          {changes.map((item) => (
            <label
              key={item.tempId}
              className="flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-border bg-surface p-3 text-xs hover:bg-bg/40"
            >
              <div className="flex items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={item.selected !== false}
                  onChange={() => toggleChange(item.tempId)}
                  className="mt-0.5 h-4 w-4 rounded border-border-strong text-accent"
                />
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge
                      variant={item.action === 'reschedule' ? 'warning' : 'accent'}
                      size="sm"
                    >
                      {item.action === 'reschedule' ? 'Move Missed' : 'New Reinforcement'}
                    </Badge>
                    <span className="font-semibold text-primary">{item.title}</span>
                  </div>
                  <p className="text-[11px] text-text-secondary">{item.reason}</p>
                </div>
              </div>

              <div className="flex shrink-0 flex-col items-end gap-1">
                <Badge
                  variant={getPriorityBadgeVariant(item.priority)}
                  size="sm"
                >
                  {item.priority}
                </Badge>
                <span className="inline-flex items-center gap-1 tabular-nums text-[11px] text-text-muted">
                  <Sparkles className="h-3 w-3 text-accent" />
                  {item.toDate} · <Clock className="h-3 w-3" />
                  {item.duration}m
                </span>
              </div>
            </label>
          ))}
        </div>
      </div>
    </Modal>
  );
}
