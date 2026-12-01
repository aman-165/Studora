import { Award, Flame, Target } from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ProgressBar,
} from '@/components/common';

export function StudyStreakCard({ streak }) {
  const {
    currentStreak = 0,
    longestStreak = 0,
    weeklyGoalHours = 18,
    studyHoursThisWeek = 0,
  } = streak || {};

  return (
    <Card padding="compact">
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <Flame className="h-4 w-4 text-warning" />
          <CardTitle>Study Streak & Goal</CardTitle>
        </div>
        <CardDescription>
          Consistency beats last-minute cramming.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-border bg-bg p-3">
            <p className="text-[11px] font-medium text-text-muted">
              Current Streak
            </p>
            <p className="mt-1 tabular-nums font-display text-xl font-bold text-primary">
              {currentStreak} {currentStreak === 1 ? 'day' : 'days'}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-bg p-3">
            <p className="flex items-center gap-1 text-[11px] font-medium text-text-muted">
              <Award className="h-3 w-3 text-accent" />
              Longest
            </p>
            <p className="mt-1 tabular-nums font-display text-xl font-bold text-primary">
              {longestStreak} {longestStreak === 1 ? 'day' : 'days'}
            </p>
          </div>
        </div>

        <div className="space-y-1.5 rounded-xl border border-border bg-surface p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-text-secondary">
              <Target className="h-3.5 w-3.5 text-accent" />
              Weekly Goal
            </span>
            <span className="tabular-nums font-semibold text-primary">
              {studyHoursThisWeek} / {weeklyGoalHours} hrs
            </span>
          </div>
          <ProgressBar
            value={studyHoursThisWeek}
            max={weeklyGoalHours}
            variant={studyHoursThisWeek >= weeklyGoalHours ? 'success' : 'accent'}
            size="sm"
          />
        </div>
      </CardContent>
    </Card>
  );
}
