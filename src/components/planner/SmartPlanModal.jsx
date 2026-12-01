import { useEffect, useMemo, useState } from 'react';
import { Clock, Sparkles } from 'lucide-react';
import {
  Badge,
  Button,
  EmptyState,
  Input,
  Modal,
} from '@/components/common';
import { useToast } from '@/hooks/useToast';
import { createStudySessionsBatch } from '@/services/plannerService';
import { toLocalDateString } from '@/utils/dateUtils';
import { getPriorityBadgeVariant } from '@/utils/priorityEngine';
import { generateSmartStudyPlan } from '@/utils/smartPlanner';
import { getDateBudgetInfo } from '@/utils/studyBudget';

export function SmartPlanModal({
  isOpen,
  onClose,
  userId,
  defaultDate,
  weeklyGoalHours = 18,
  studyBudget = null,
  subjects = [],
  exams = [],
  tasks = [],
  existingSessions = [],
  onGenerated,
}) {
  const toast = useToast();

  const defaultDailyMinutes = Math.max(
    60,
    Math.min(360, Math.round(((weeklyGoalHours || 18) / 7) * 60 / 15) * 15)
  );

  const [targetDate, setTargetDate] = useState(
    defaultDate || toLocalDateString(new Date())
  );
  const initialBudget = getDateBudgetInfo(
    defaultDate || toLocalDateString(new Date()),
    studyBudget
  );
  const [availableMinutes, setAvailableMinutes] = useState(
    String(studyBudget ? initialBudget.targetMinutes : defaultDailyMinutes)
  );
  const [startTime, setStartTime] = useState(
    studyBudget ? initialBudget.preferredStartTime : '18:00'
  );
  const [energyLevel, setEnergyLevel] = useState('Medium');
  const [excludedKeys, setExcludedKeys] = useState(new Set());
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const resolvedDate = defaultDate || toLocalDateString(new Date());
    const dateBudget = getDateBudgetInfo(resolvedDate, studyBudget);
    setTargetDate(resolvedDate);
    setAvailableMinutes(
      String(studyBudget ? dateBudget.targetMinutes : defaultDailyMinutes)
    );
    setStartTime(studyBudget ? dateBudget.preferredStartTime : '18:00');
    setEnergyLevel('Medium');
    setExcludedKeys(new Set());
  }, [isOpen, defaultDate, defaultDailyMinutes, studyBudget]);

  const parsedMinutes = Number(availableMinutes);
  const budgetError =
    availableMinutes !== '' && (!Number.isFinite(parsedMinutes) || parsedMinutes < 25)
      ? 'Enter at least 25 minutes to generate study blocks.'
      : '';

  const plan = useMemo(
    () =>
      generateSmartStudyPlan({
        subjects,
        exams,
        tasks,
        existingSessions,
        targetDate,
        availableMinutes: Number(availableMinutes || 120),
        startTime,
        weeklyGoalHours,
        energyLevel,
      }),
    [
      subjects,
      exams,
      tasks,
      existingSessions,
      targetDate,
      availableMinutes,
      startTime,
      weeklyGoalHours,
      energyLevel,
    ]
  );

  const selectedBlocks = useMemo(
    () => plan.blocks.filter((b) => !excludedKeys.has(b.key)),
    [plan.blocks, excludedKeys]
  );

  const toggleBlock = (key) => {
    setExcludedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleSavePlan = async () => {
    if (selectedBlocks.length === 0) return;
    setSaving(true);
    try {
      await createStudySessionsBatch(userId, selectedBlocks);
      toast.success(
        'Smart Study Plan saved',
        `Scheduled ${selectedBlocks.length} session${
          selectedBlocks.length > 1 ? 's' : ''
        } for ${targetDate}.`
      );
      onGenerated?.();
      onClose();
    } catch (err) {
      toast.error(
        'Could not save plan',
        err?.message || 'Please try again.'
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
      title="Smart Study Plan Generator"
      description="Builds a rule-based study schedule from your exam dates, unfinished topics, revision flags, and available time."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            variant="accent"
            leftIcon={Sparkles}
            isLoading={saving}
            disabled={selectedBlocks.length === 0}
            onClick={handleSavePlan}
          >
            Add {selectedBlocks.length} Session
            {selectedBlocks.length === 1 ? '' : 's'} to Planner
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        {/* Configuration Inputs */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Input
            label="Target Date"
            type="date"
            value={targetDate}
            onChange={(e) => {
              const nextDate = e.target.value;
              setTargetDate(nextDate);
              if (studyBudget && nextDate) {
                const info = getDateBudgetInfo(nextDate, studyBudget);
                setAvailableMinutes(String(info.targetMinutes));
                setStartTime(info.preferredStartTime);
              }
            }}
          />
          <Input
            label="Available Time (min)"
            type="number"
            min="25"
            max="600"
            step="15"
            value={availableMinutes}
            error={budgetError}
            onChange={(e) => setAvailableMinutes(e.target.value)}
          />
          <Input
            label="Start Time"
            type="time"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
          />
        </div>

        {/* Presets & Current Energy */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-text-muted">Quick budget:</span>
            {[60, 120, 180, 240].map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => setAvailableMinutes(String(mins))}
                className={`cursor-pointer rounded-md border px-2.5 py-1 font-medium transition-colors ${
                  Number(availableMinutes) === mins
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-border bg-bg text-text-secondary hover:text-primary'
                }`}
              >
                {mins / 60}h
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-text-muted">Energy:</span>
            {['Low', 'Medium', 'High'].map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setEnergyLevel(lvl)}
                className={`cursor-pointer rounded-md border px-2 py-1 font-medium transition-colors ${
                  energyLevel === lvl
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-border bg-bg text-text-secondary hover:text-primary'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        {/* Generated Plan Preview */}
        {plan.blocks.length === 0 ? (
          <EmptyState
            icon={Sparkles}
            title="No unscheduled study items found"
            description="Add unfinished syllabus topics or incomplete tasks—or pick a different date if everything is already scheduled for today."
          />
        ) : (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs text-text-secondary">
              <span>
                Recommended Schedule ({selectedBlocks.length} selected)
              </span>
              <span className="tabular-nums font-semibold text-primary">
                {selectedBlocks.reduce((sum, b) => sum + b.duration, 0)} min
                allocated
              </span>
            </div>

            {plan.blocks.map((block) => {
              const checked = !excludedKeys.has(block.key);
              return (
                <label
                  key={block.key}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors select-none ${
                    checked
                      ? 'border-border-strong bg-surface'
                      : 'border-border bg-bg/60 opacity-60'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleBlock(block.key)}
                    className="mt-1 h-4 w-4 rounded border-border-strong text-accent focus:ring-accent"
                  />

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          style={{ backgroundColor: block.subjectColor }}
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                        />
                        <p className="truncate text-sm font-semibold text-primary">
                          {block.subjectName}: {block.title}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <Badge
                          variant={getPriorityBadgeVariant(block.priority)}
                          size="sm"
                        >
                          {block.priority}
                        </Badge>
                        <Badge variant="neutral" size="sm">
                          {block.session_type}
                        </Badge>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-text-secondary">
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Clock className="h-3.5 w-3.5 text-text-muted" />
                        {block.start_time} · {block.duration} min
                      </span>
                      <span className="text-accent">{block.reason}</span>
                    </div>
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
