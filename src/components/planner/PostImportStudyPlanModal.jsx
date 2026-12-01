import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Clock, Sparkles } from 'lucide-react';
import {
  Badge,
  Button,
  Input,
  LoadingSpinner,
  Modal,
  Select,
} from '@/components/common';
import { useToast } from '@/hooks/useToast';
import { createExam } from '@/services/examService';
import {
  createStudySessionsBatch,
  fetchPlannerWorkspace,
} from '@/services/plannerService';
import { fetchSubjectById } from '@/services/subjectService';
import { toLocalDateString } from '@/utils/dateUtils';
import { getPriorityBadgeVariant } from '@/utils/priorityEngine';
import { generateMultiDayStudyPlan } from '@/utils/smartPlanner';
import { getStudyBudgetPrefs } from '@/utils/studyBudget';

const WEEKDAY_OPTIONS = [
  { id: 1, label: 'Mon' },
  { id: 2, label: 'Tue' },
  { id: 3, label: 'Wed' },
  { id: 4, label: 'Thu' },
  { id: 5, label: 'Fri' },
  { id: 6, label: 'Sat' },
  { id: 0, label: 'Sun' },
];

export function PostImportStudyPlanModal({
  isOpen,
  onClose,
  userId,
  subjectId,
  subjectName = '',
  initialExamDate = '',
  onScheduled,
}) {
  const toast = useToast();
  const budget = useMemo(() => getStudyBudgetPrefs(userId), [userId]);

  const [loadingContext, setLoadingContext] = useState(false);
  const [subjectDetail, setSubjectDetail] = useState(null);
  const [existingSessions, setExistingSessions] = useState([]);
  const [existingExams, setExistingExams] = useState([]);

  const [examDate, setExamDate] = useState(initialExamDate || '');
  const [dailyMinutes, setDailyMinutes] = useState(
    String(budget.weekdayMinutes || 120)
  );
  const [startTime, setStartTime] = useState(budget.preferredStartTime || '18:00');
  const [horizonDays, setHorizonDays] = useState('7');
  const [availableWeekdays, setAvailableWeekdays] = useState([1, 2, 3, 4, 5, 6]);
  const [excludedKeys, setExcludedKeys] = useState(new Set());
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen || !userId || !subjectId) return;
    let active = true;

    setExamDate(initialExamDate || '');
    setDailyMinutes(String(budget.weekdayMinutes || 120));
    setStartTime(budget.preferredStartTime || '18:00');
    setHorizonDays('7');
    setAvailableWeekdays([1, 2, 3, 4, 5, 6]);
    setExcludedKeys(new Set());
    setLoadingContext(true);

    Promise.all([
      fetchSubjectById(userId, subjectId),
      fetchPlannerWorkspace(userId),
    ])
      .then(([subj, planner]) => {
        if (!active) return;
        setSubjectDetail(subj);
        setExistingSessions(planner?.sessions || []);
        setExistingExams(planner?.exams || []);
      })
      .catch(() => {
        if (active) setSubjectDetail(null);
      })
      .finally(() => {
        if (active) setLoadingContext(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, userId, subjectId, initialExamDate, budget]);

  const targetSubject = useMemo(() => {
    if (!subjectDetail) return null;
    return {
      ...subjectDetail,
      exam_date: examDate || subjectDetail.exam_date || null,
    };
  }, [subjectDetail, examDate]);

  const plan = useMemo(() => {
    if (!targetSubject) return { days: [], blocks: [], totalMinutes: 0 };
    return generateMultiDayStudyPlan({
      subjects: [targetSubject],
      exams: existingExams,
      tasks: [],
      existingSessions,
      startDate: toLocalDateString(new Date()),
      horizonDays: Number(horizonDays || 7),
      dailyMinutes: Number(dailyMinutes || 120),
      availableWeekdays,
      startTime,
    });
  }, [
    targetSubject,
    existingExams,
    existingSessions,
    horizonDays,
    dailyMinutes,
    availableWeekdays,
    startTime,
  ]);

  const selectedBlocks = useMemo(
    () =>
      plan.blocks.filter(
        (b) => !excludedKeys.has(`${b.session_date}::${b.key}`)
      ),
    [plan.blocks, excludedKeys]
  );

  const toggleWeekday = (dayNum) => {
    setAvailableWeekdays((prev) =>
      prev.includes(dayNum)
        ? prev.filter((d) => d !== dayNum)
        : [...prev, dayNum]
    );
  };

  const toggleBlockKey = (compoundKey) => {
    setExcludedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(compoundKey)) next.delete(compoundKey);
      else next.add(compoundKey);
      return next;
    });
  };

  const handleSavePlan = async () => {
    if (selectedBlocks.length === 0) return;
    setSaving(true);
    try {
      const hasExamRecord = existingExams.some(
        (e) => e.subject_id === subjectId && e.exam_date === examDate
      );
      if (examDate && !hasExamRecord) {
        await createExam(userId, {
          subject_id: subjectId,
          exam_name: `${targetSubject?.name || subjectName || 'Subject'} Final Exam`,
          exam_date: examDate,
          exam_type: 'Final',
          notes: 'Created from AI Syllabus Study Plan Wizard.',
        });
      }

      await createStudySessionsBatch(userId, selectedBlocks);
      toast.success(
        'Study plan scheduled',
        `Added ${selectedBlocks.length} realistic study block${
          selectedBlocks.length === 1 ? '' : 's'
        } across ${plan.days.length} day${plan.days.length === 1 ? '' : 's'}.`
      );
      onScheduled?.();
      onClose();
    } catch (err) {
      toast.error(
        'Could not create study plan',
        err?.message || 'Please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={saving ? undefined : onClose}
      size="lg"
      title={`Generate Study Plan — ${targetSubject?.name || subjectName || 'New Subject'}`}
      description="Turn your newly imported syllabus into a realistic multi-day study schedule respecting your daily cap and existing calendar blocks."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Skip for Now
          </Button>
          <Button
            variant="accent"
            leftIcon={Sparkles}
            isLoading={saving}
            disabled={loadingContext || selectedBlocks.length === 0}
            onClick={handleSavePlan}
          >
            Schedule {selectedBlocks.length} Study Block
            {selectedBlocks.length === 1 ? '' : 's'}
          </Button>
        </>
      }
    >
      {loadingContext ? (
        <div className="flex flex-col items-center gap-3 py-10">
          <LoadingSpinner size="lg" />
          <p className="text-xs text-text-secondary">
            Loading imported units &amp; checking existing study sessions...
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <Input
              label="Exam Date (Optional)"
              type="date"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
            />
            <Input
              label="Daily Goal (min)"
              type="number"
              min="30"
              max="360"
              step="15"
              value={dailyMinutes}
              onChange={(e) => setDailyMinutes(e.target.value)}
            />
            <Input
              label="Preferred Time"
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
            />
            <Select
              label="Planning Window"
              value={horizonDays}
              onChange={(e) => setHorizonDays(e.target.value)}
              options={[
                { value: '7', label: 'Next 7 days' },
                { value: '14', label: 'Next 14 days' },
                { value: '21', label: 'Next 21 days' },
              ]}
            />
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-primary">
              Available Study Days
            </span>
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAY_OPTIONS.map((day) => {
                const active = availableWeekdays.includes(day.id);
                return (
                  <button
                    key={day.id}
                    type="button"
                    onClick={() => toggleWeekday(day.id)}
                    aria-pressed={active}
                    className={
                      active
                        ? 'rounded-lg border border-accent-border bg-accent-soft px-3 py-1 text-xs font-semibold text-accent'
                        : 'rounded-lg border border-border bg-surface px-3 py-1 text-xs font-medium text-text-muted'
                    }
                  >
                    {day.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-border pt-3 text-xs text-text-secondary">
            <span>
              Allocated{' '}
              <strong className="text-primary">
                {selectedBlocks.reduce((s, b) => s + b.duration, 0)} min
              </strong>{' '}
              across <strong className="text-primary">{plan.days.length}</strong>{' '}
              day(s)
            </span>
            <span>Daily cap respected</span>
          </div>

          {plan.days.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-text-secondary">
              No open blocks could be generated. Check that at least one study day and topic are available.
            </p>
          ) : (
            <div className="max-h-72 space-y-3 overflow-y-auto pr-1">
              {plan.days.map((day) => (
                <div
                  key={day.dateStr}
                  className="space-y-2 rounded-xl border border-border bg-bg/50 p-3"
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-primary">
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarDays className="h-3.5 w-3.5 text-accent" />
                      {day.dateStr}
                    </span>
                    <span className="tabular-nums text-text-muted">
                      {day.totalMinutes} min planned
                    </span>
                  </div>

                  {day.blocks.map((block) => {
                    const compoundKey = `${block.session_date}::${block.key}`;
                    const checked = !excludedKeys.has(compoundKey);
                    return (
                      <label
                        key={compoundKey}
                        className="flex cursor-pointer items-start justify-between gap-2 rounded-lg border border-border bg-surface p-2 text-xs"
                      >
                        <div className="flex items-start gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleBlockKey(compoundKey)}
                            className="mt-0.5 h-4 w-4 rounded border-border-strong text-accent"
                          />
                          <div>
                            <p className="font-semibold text-primary">{block.title}</p>
                            <p className="text-[11px] text-text-secondary">
                              {block.unitLabel} · {block.reason}
                            </p>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <Badge
                            variant={getPriorityBadgeVariant(block.priority)}
                            size="sm"
                          >
                            {block.priority}
                          </Badge>
                          <span className="inline-flex items-center gap-1 tabular-nums text-text-muted">
                            <Clock className="h-3 w-3" />
                            {block.duration}m
                          </span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
