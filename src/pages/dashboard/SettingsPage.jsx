import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  CalendarClock,
  CheckCircle2,
  Clock,
  Database,
  FileJson,
  FileSpreadsheet,
  KeyRound,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  Save,
  ShieldCheck,
  Sun,
  Target,
  User,
} from 'lucide-react';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  SegmentedTabs,
  SkeletonCard,
} from '@/components/common';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { ROUTES } from '@/lib/constants';
import { authService } from '@/services/authService';
import { fetchUserExportData } from '@/services/exportService';
import { toLocalDateString } from '@/utils/dateUtils';
import {
  buildExamsCsv,
  buildFullBackupJson,
  buildQuestionBankCsv,
  buildStudySessionsCsv,
  buildSyllabusCsv,
  buildTasksCsv,
  downloadTextFile,
  validateBackupPayload,
} from '@/utils/exportUtils';
import {
  EXAM_LEAD_DAY_OPTIONS,
  getNotificationPrefs,
  saveNotificationPrefs,
} from '@/utils/notificationBuilder';
import {
  getGamificationEnabled,
  saveGamificationEnabled,
} from '@/utils/gamificationAndWidgets';
import {
  getStudyBudgetPrefs,
  saveStudyBudgetPrefs,
} from '@/utils/studyBudget';
import { getThemePreference, saveThemePreference } from '@/utils/theme';

const DEFAULTS = {
  weekly_study_goal_hours: '18',
  pomodoro_focus_minutes: '25',
  pomodoro_short_break_minutes: '5',
  pomodoro_long_break_minutes: '15',
};

export default function SettingsPage() {
  const { user, profile, loading, updateProfile } = useAuth();
  const toast = useToast();

  const [form, setForm] = useState(DEFAULTS);
  const [notifPrefs, setNotifPrefs] = useState(() =>
    getNotificationPrefs(user?.id)
  );
  const [gamificationEnabled, setGamificationEnabled] = useState(() =>
    getGamificationEnabled(user?.id)
  );
  const [budgetForm, setBudgetForm] = useState(() =>
    getStudyBudgetPrefs(user?.id, profile?.weekly_study_goal_hours)
  );
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [exportingKey, setExportingKey] = useState('');
  const [backupCheck, setBackupCheck] = useState(null);
  const [activeTab, setActiveTab] = useState('study');
  const [themePref, setThemePref] = useState(() => getThemePreference());
  const backupInputRef = useRef(null);

  useEffect(() => {
    setNotifPrefs(getNotificationPrefs(user?.id));
    setGamificationEnabled(getGamificationEnabled(user?.id));
    setBudgetForm(
      getStudyBudgetPrefs(user?.id, profile?.weekly_study_goal_hours)
    );
  }, [user?.id, profile?.weekly_study_goal_hours]);

  useEffect(() => {
    if (!profile) return;
    setForm({
      weekly_study_goal_hours: String(profile.weekly_study_goal_hours ?? 18),
      pomodoro_focus_minutes: String(profile.pomodoro_focus_minutes ?? 25),
      pomodoro_short_break_minutes: String(
        profile.pomodoro_short_break_minutes ?? 5
      ),
      pomodoro_long_break_minutes: String(
        profile.pomodoro_long_break_minutes ?? 15
      ),
    });
  }, [profile]);

  const handleChange = (field) => (event) => {
    const value = event.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  const validate = () => {
    const next = {};
    const goal = Number(form.weekly_study_goal_hours);
    const focus = Number(form.pomodoro_focus_minutes);
    const shortBreak = Number(form.pomodoro_short_break_minutes);
    const longBreak = Number(form.pomodoro_long_break_minutes);

    if (!Number.isFinite(goal) || goal < 1 || goal > 120) {
      next.weekly_study_goal_hours = 'Enter between 1 and 120 hours.';
    }
    if (!Number.isFinite(focus) || focus < 5 || focus > 120) {
      next.pomodoro_focus_minutes = 'Enter between 5 and 120 minutes.';
    }
    if (!Number.isFinite(shortBreak) || shortBreak < 1 || shortBreak > 30) {
      next.pomodoro_short_break_minutes = 'Enter between 1 and 30 minutes.';
    }
    if (!Number.isFinite(longBreak) || longBreak < 5 || longBreak > 60) {
      next.pomodoro_long_break_minutes = 'Enter between 5 and 60 minutes.';
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!validate()) return;

    setSaving(true);
    try {
      await updateProfile({
        weekly_study_goal_hours: Number(form.weekly_study_goal_hours),
        pomodoro_focus_minutes: Number(form.pomodoro_focus_minutes),
        pomodoro_short_break_minutes: Number(form.pomodoro_short_break_minutes),
        pomodoro_long_break_minutes: Number(form.pomodoro_long_break_minutes),
      });
      toast.success(
        'Settings saved',
        'Your study goal and Pomodoro timer defaults are now active.'
      );
    } catch (err) {
      toast.error('Save failed', err?.message || 'Could not update settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = () => {
    setForm(DEFAULTS);
    setErrors({});
    toast.info('Defaults loaded', 'Click Save Preferences to persist changes.');
  };

  const handleToggleNotifPref = (key) => {
    const next = { ...notifPrefs, [key]: !notifPrefs[key] };
    setNotifPrefs(next);
    saveNotificationPrefs(user?.id, next);
    toast.success('Alert preference updated', 'Navbar reminders refreshed.');
  };

  const handleExamLeadDaysChange = (days) => {
    const next = { ...notifPrefs, examLeadDays: Number(days) };
    setNotifPrefs(next);
    saveNotificationPrefs(user?.id, next);
    toast.success('Reminder timing updated', `Exam alerts active ${days} days ahead.`);
  };

  const handleExport = async (type) => {
    if (!user?.id || exportingKey) return;

    setExportingKey(type);
    try {
      const data = await fetchUserExportData(user.id);
      const stamp = toLocalDateString(new Date());

      const generators = {
        json: {
          filename: `studora-backup-${stamp}.json`,
          mimeType: 'application/json;charset=utf-8',
          label: 'Full JSON backup',
          content: buildFullBackupJson(data),
        },
        sessions: {
          filename: `studora-sessions-${stamp}.csv`,
          mimeType: 'text/csv;charset=utf-8',
          label: 'Study sessions CSV',
          content: buildStudySessionsCsv(data.study_sessions, data.subjectMap),
        },
        syllabus: {
          filename: `studora-syllabus-${stamp}.csv`,
          mimeType: 'text/csv;charset=utf-8',
          label: 'Syllabus progress CSV',
          content: buildSyllabusCsv(data.subjects),
        },
        tasks: {
          filename: `studora-tasks-${stamp}.csv`,
          mimeType: 'text/csv;charset=utf-8',
          label: 'Tasks CSV',
          content: buildTasksCsv(data.tasks, data.subjectMap),
        },
        exams: {
          filename: `studora-exams-${stamp}.csv`,
          mimeType: 'text/csv;charset=utf-8',
          label: 'Exams CSV',
          content: buildExamsCsv(data.exams, data.subjectMap),
        },
        questions: {
          filename: `studora-questions-${stamp}.csv`,
          mimeType: 'text/csv;charset=utf-8',
          label: 'Question Bank CSV',
          content: buildQuestionBankCsv(data.topic_questions, data.subjectMap),
        },
      };

      const target = generators[type];
      if (!target) return;

      downloadTextFile(target.filename, target.content, target.mimeType);
      toast.success('Export ready', `${target.label} downloaded.`);
    } catch (err) {
      toast.error(
        'Export failed',
        err?.message || 'Could not export your study data.'
      );
    } finally {
      setExportingKey('');
    }
  };

  const handleVerifyBackupFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const content = await file.text();
      const verification = validateBackupPayload(content);
      setBackupCheck({ fileName: file.name, ...verification });
      if (verification.valid) {
        toast.success('Backup verified', `${file.name} passed schema verification.`);
      } else {
        toast.error('Invalid backup file', verification.error || 'Schema mismatch.');
      }
    } catch (err) {
      toast.error('Verification failed', err?.message || 'Could not inspect backup file.');
    } finally {
      event.target.value = '';
    }
  };

  const handleSendPasswordReset = async () => {
    if (!user?.email) return;
    setSendingReset(true);
    try {
      await authService.requestPasswordReset(user.email);
      toast.success(
        'Reset link sent',
        `Check ${user.email} for password reset instructions.`
      );
    } catch (err) {
      toast.error(
        'Failed to send email',
        err?.message || 'Please try again later.'
      );
    } finally {
      setSendingReset(false);
    }
  };

  return (
    <DashboardLayout
      title="Settings"
      subtitle="Make STUDORA work the way you like—from study goals and timer settings to reminders, appearance, and your data."
    >
      {loading ? (
        <div className="space-y-4 sm:space-y-5">
          <SkeletonCard lines={4} />
          <SkeletonCard lines={3} />
        </div>
      ) : (
        <div className="max-w-4xl space-y-4 sm:space-y-5">
          <SegmentedTabs
            ariaLabel="Settings sections"
            activeTab={activeTab}
            onChange={setActiveTab}
            tabs={[
              { id: 'study', label: 'Study routine', icon: Target },
              { id: 'appearance', label: 'Look & feel', icon: Palette },
              { id: 'notifications', label: 'Reminders', icon: Bell },
              { id: 'data', label: 'Your data', icon: Database },
              { id: 'account', label: 'Account', icon: User },
            ]}
          />

          {activeTab === 'study' && (
          <div className="space-y-4 sm:space-y-5">
          <form onSubmit={handleSubmit} noValidate className="space-y-4 sm:space-y-5">
            {/* Study Goals */}
            <Card className="overflow-hidden">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Target className="h-4.5 w-4.5 text-accent" />
                  <CardTitle>Your weekly study goal</CardTitle>
                </div>
                <CardDescription>
                  Used by Dashboard, Study Streak, Analytics, and the Smart
                  Priority engine to evaluate weekly capacity.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="max-w-xs">
                  <Input
                    label="How many hours do you want to study each week?"
                    type="number"
                    min="1"
                    max="120"
                    value={form.weekly_study_goal_hours}
                    onChange={handleChange('weekly_study_goal_hours')}
                    error={errors.weekly_study_goal_hours}
                    helperText="Choose a realistic goal you can maintain throughout the semester."
                  />
                </div>
              </CardContent>
            </Card>

            {/* Pomodoro Preferences */}
            <Card className="overflow-hidden">
              <CardHeader
                action={
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    leftIcon={RotateCcw}
                    onClick={handleResetDefaults}
                  >
                    Defaults
                  </Button>
                }
              >
                <div className="flex items-center gap-2">
                  <Clock className="h-4.5 w-4.5 text-accent" />
                  <CardTitle>Your focus and break times</CardTitle>
                </div>
                <CardDescription>
                  Set how long you focus before taking a break. You can change these anytime.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 sm:space-y-5">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <Input
                    label="Focus time (minutes)"
                    type="number"
                    min="5"
                    max="120"
                    value={form.pomodoro_focus_minutes}
                    onChange={handleChange('pomodoro_focus_minutes')}
                    error={errors.pomodoro_focus_minutes}
                  />
                  <Input
                    label="Quick break (minutes)"
                    type="number"
                    min="1"
                    max="30"
                    value={form.pomodoro_short_break_minutes}
                    onChange={handleChange('pomodoro_short_break_minutes')}
                    error={errors.pomodoro_short_break_minutes}
                  />
                  <Input
                    label="Long break (minutes)"
                    type="number"
                    min="5"
                    max="60"
                    value={form.pomodoro_long_break_minutes}
                    onChange={handleChange('pomodoro_long_break_minutes')}
                    error={errors.pomodoro_long_break_minutes}
                  />
                </div>

                <div className="flex justify-end border-t border-border pt-4">
                  <Button
                    type="submit"
                    variant="accent"
                    leftIcon={Save}
                    isLoading={saving}
                  >
                    Save Preferences
                  </Button>
                </div>
              </CardContent>
            </Card>
          </form>

          {/* Daily Study Availability Budget */}
          <Card className="overflow-hidden">
            <CardHeader>
              <div className="flex items-center gap-2">
                <CalendarClock className="h-4.5 w-4.5 text-accent" />
                <CardTitle>When you are available to study</CardTitle>
              </div>
              <CardDescription>
                Tell the planner how much time you usually have. It will try to keep your schedule realistic.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 sm:space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Input
                  label="Weekday study time (minutes)"
                  type="number"
                  min="30"
                  max="600"
                  step="15"
                  value={budgetForm.weekdayMinutes}
                  onChange={(e) =>
                    setBudgetForm((prev) => ({
                      ...prev,
                      weekdayMinutes: Number(e.target.value || 120),
                    }))
                  }
                />
                <Input
                  label="Weekend study time (minutes)"
                  type="number"
                  min="30"
                  max="600"
                  step="15"
                  value={budgetForm.weekendMinutes}
                  onChange={(e) =>
                    setBudgetForm((prev) => ({
                      ...prev,
                      weekendMinutes: Number(e.target.value || 180),
                    }))
                  }
                />
                <Input
                  label="Maximum per day (minutes)"
                  type="number"
                  min="60"
                  max="720"
                  step="15"
                  value={budgetForm.maxDailyMinutes}
                  onChange={(e) =>
                    setBudgetForm((prev) => ({
                      ...prev,
                      maxDailyMinutes: Number(e.target.value || 240),
                    }))
                  }
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Usual weekday start time"
                  type="time"
                  value={budgetForm.preferredStartTime}
                  onChange={(e) =>
                    setBudgetForm((prev) => ({
                      ...prev,
                      preferredStartTime: e.target.value,
                    }))
                  }
                />
                <Input
                  label="Usual weekend start time"
                  type="time"
                  value={budgetForm.weekendStartTime}
                  onChange={(e) =>
                    setBudgetForm((prev) => ({
                      ...prev,
                      weekendStartTime: e.target.value,
                    }))
                  }
                />
              </div>

              <div className="flex justify-end border-t border-border pt-4">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  leftIcon={Save}
                  onClick={() => {
                    saveStudyBudgetPrefs(user?.id, budgetForm);
                    toast.success(
                      'Study budget saved',
                      'Smart Planner and Auto-Rebalancer now use your daily limits.'
                    );
                  }}
                >
                  Save Daily Budget
                </Button>
              </div>
            </CardContent>
          </Card>
          </div>
          )}

          {activeTab === 'appearance' && (
            <div className="space-y-6">
              <Card className="overflow-hidden">
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Palette className="h-4.5 w-4.5 text-accent" />
                    <CardTitle>Choose your appearance</CardTitle>
                  </div>
                  <CardDescription>
                    Choose a theme that feels comfortable while you study. You can also turn study rewards on or off.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4 sm:space-y-5">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {[
                      { id: 'light', label: 'Light', desc: 'Bright and clean', icon: Sun },
                      { id: 'dark', label: 'Dark', desc: 'Comfortable in low light', icon: Moon },
                      { id: 'system', label: 'System', desc: 'Follow your device', icon: Monitor },
                    ].map((opt) => {
                      const Icon = opt.icon;
                      const selected = themePref === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setThemePref(opt.id);
                            saveThemePreference(opt.id);
                            toast.success('Theme updated', `Appearance set to ${opt.label}.`);
                          }}
                          className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                            selected
                              ? 'border-accent bg-accent-soft/50 text-primary'
                              : 'border-border bg-bg/50 text-text-secondary hover:border-border-strong'
                          }`}
                        >
                          <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${selected ? 'text-accent' : 'text-text-muted'}`} />
                          <div>
                            <p className="text-xs font-semibold text-primary sm:text-sm">
                              {opt.label}
                            </p>
                            <p className="text-[11px] text-text-muted">{opt.desc}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-border bg-bg/50 px-3.5 py-2.5 text-xs font-medium text-primary select-none sm:text-sm">
                    <div>
                      <span className="block">Enable XP, Levels &amp; Study rewards</span>
                      <span className="block text-[11px] font-normal text-text-muted">
                        Turn off for a calm, distraction-free view without XP, ranks, badges, or streaks.
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(gamificationEnabled)}
                      onChange={() => {
                        const next = !gamificationEnabled;
                        setGamificationEnabled(next);
                        saveGamificationEnabled(user?.id, next);
                        toast.success(
                          next ? 'Study rewards enabled' : 'Calm mode enabled',
                          next
                            ? 'XP, streaks, and milestones are visible.'
                            : 'XP, ranks, and streak badges are now hidden.'
                        );
                      }}
                      className="h-4 w-4 rounded border-border-strong text-accent focus:ring-accent"
                    />
                  </label>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Notification Preferences */}
          {activeTab === 'notifications' && (
          <Card className="overflow-hidden">
            <CardHeader>
              <div className="flex items-center gap-2">
                <Bell className="h-4.5 w-4.5 text-accent" />
                <CardTitle>In-App Notification Preferences</CardTitle>
              </div>
              <CardDescription>
                Choose which reminders appear in your header notification bell.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3.5">
              <div className="flex flex-col gap-2 rounded-lg border border-border bg-bg/50 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <label
                    htmlFor="exam-lead-days"
                    className="block text-xs font-medium text-primary sm:text-sm"
                  >
                    Exam alert lead window
                  </label>
                  <p className="text-[11px] text-text-muted">
                    Show upcoming exams in the notification bell this many days in advance.
                  </p>
                </div>
                <select
                  id="exam-lead-days"
                  value={Number(notifPrefs.examLeadDays ?? 5)}
                  onChange={(e) => handleExamLeadDaysChange(e.target.value)}
                  disabled={!notifPrefs.examAlerts}
                  className="h-9 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-primary focus:border-accent focus:outline-none disabled:opacity-50"
                >
                  {EXAM_LEAD_DAY_OPTIONS.map((days) => (
                    <option key={days} value={days}>
                      {days === 1 ? '1 day before' : `${days} days before`}
                    </option>
                  ))}
                </select>
              </div>

              {[
                {
                  key: 'examAlerts',
                  label: `Upcoming exam alerts (within ${notifPrefs.examLeadDays ?? 5} ${
                    Number(notifPrefs.examLeadDays ?? 5) === 1 ? 'day' : 'days'
                  })`,
                },
                {
                  key: 'overdueTasks',
                  label: 'Overdue task reminders',
                },
                {
                  key: 'dueTodayTasks',
                  label: 'Tasks due today reminders',
                },
                {
                  key: 'missedSessions',
                  label: 'Missed study session alerts',
                },
                {
                  key: 'revisionReminders',
                  label: 'Spaced revision due reminders',
                },
                {
                  key: 'todaySessions',
                  label: "Today's planned study sessions",
                },
              ].map((pref) => (
                <label
                  key={pref.key}
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-border bg-bg/50 px-3.5 py-2.5 text-xs font-medium text-primary select-none sm:text-sm"
                >
                  <span>{pref.label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(notifPrefs[pref.key])}
                    onChange={() => handleToggleNotifPref(pref.key)}
                    className="h-4 w-4 rounded border-border-strong text-accent focus:ring-accent"
                  />
                </label>
              ))}
            </CardContent>
          </Card>
          )}

          {/* Data Export & Backup */}
          {activeTab === 'data' && (
          <Card className="overflow-hidden">
            <CardHeader>
              <div className="flex items-center gap-2">
                <Database className="h-4.5 w-4.5 text-accent" />
                <CardTitle>Data Export &amp; Backup</CardTitle>
              </div>
              <CardDescription>
                Download a complete JSON snapshot of your account or export individual study logs as spreadsheets.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 sm:space-y-5">
              <div className="flex flex-wrap gap-2 sm:gap-2.5">
                {[
                  {
                    key: 'json',
                    label: 'Full Backup (JSON)',
                    variant: 'accent',
                    icon: FileJson,
                  },
                  {
                    key: 'sessions',
                    label: 'Study Sessions (CSV)',
                    variant: 'outline',
                    icon: FileSpreadsheet,
                  },
                  {
                    key: 'syllabus',
                    label: 'Syllabus Progress (CSV)',
                    variant: 'outline',
                    icon: FileSpreadsheet,
                  },
                  {
                    key: 'tasks',
                    label: 'Tasks (CSV)',
                    variant: 'outline',
                    icon: FileSpreadsheet,
                  },
                  {
                    key: 'exams',
                    label: 'Exams (CSV)',
                    variant: 'outline',
                    icon: FileSpreadsheet,
                  },
                  {
                    key: 'questions',
                    label: 'Question Bank (CSV)',
                    variant: 'outline',
                    icon: FileSpreadsheet,
                  },
                ].map((item) => (
                  <Button
                    key={item.key}
                    type="button"
                    variant={item.variant}
                    size="sm"
                    leftIcon={item.icon}
                    isLoading={exportingKey === item.key}
                    disabled={Boolean(exportingKey)}
                    onClick={() => handleExport(item.key)}
                  >
                    {item.label}
                  </Button>
                ))}
                <input
                  ref={backupInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleVerifyBackupFile}
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  leftIcon={ShieldCheck}
                  onClick={() => backupInputRef.current?.click()}
                >
                  Verify Backup File (JSON)
                </Button>
              </div>
              {backupCheck && (
                <div
                  className={`rounded-lg border px-3 py-2.5 text-xs ${
                    backupCheck.valid
                      ? 'border-success/30 bg-success-soft/40 text-primary'
                      : 'border-danger/30 bg-danger-soft/40 text-danger'
                  }`}
                >
                  {backupCheck.valid ? (
                    <div className="space-y-1">
                      <p className="flex items-center gap-1.5 font-semibold text-success">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Verified {backupCheck.fileName} (Schema v{backupCheck.schemaVersion})
                      </p>
                      <p className="text-text-secondary">
                        Subjects: {backupCheck.counts.subjects} • Topics: {backupCheck.counts.topics} • Exams:{' '}
                        {backupCheck.counts.exams} • Questions: {backupCheck.counts.topic_questions} • Documents:{' '}
                        {backupCheck.counts.academic_documents} • Quiz Attempts: {backupCheck.counts.quiz_attempts}
                      </p>
                    </div>
                  ) : (
                    <p>{backupCheck.error}</p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
          )}

          {/* Account & Security */}
          {activeTab === 'account' && (
          <Card className="overflow-hidden">
            <CardHeader>
              <div className="flex items-center gap-2">
                <KeyRound className="h-4.5 w-4.5 text-accent" />
                <CardTitle>Account &amp; Security</CardTitle>
              </div>
              <CardDescription>
                Manage your student profile or request a password reset email.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-xs text-text-secondary">
                Signed in as{' '}
                <strong className="text-primary">{user?.email}</strong>
              </div>
              <div className="flex flex-wrap gap-2 sm:gap-2.5">
                <Link to={ROUTES.PROFILE}>
                  <Button variant="outline" size="sm" leftIcon={User}>
                    Edit Profile
                  </Button>
                </Link>
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={KeyRound}
                  isLoading={sendingReset}
                  onClick={handleSendPasswordReset}
                >
                  Reset Password
                </Button>
              </div>
            </CardContent>
          </Card>
          )}
        </div>
      )}
    </DashboardLayout>
  );
}
