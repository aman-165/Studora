import { useEffect, useState } from 'react';
import { Award, Calendar, CheckCircle2, Flame, Lock, Target, TrendingUp } from 'lucide-react';
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/common';
import { cn } from '@/utils/cn';

const LEVEL_CLASSES = {
  0: 'bg-bg-subtle border-border',
  1: 'bg-accent-soft border-accent-border',
  2: 'bg-accent/40 border-accent/60',
  3: 'bg-accent/70 border-accent/85',
  4: 'bg-accent border-accent',
};

const ROW_DAY_LABELS = ['Mon', '', 'Wed', '', 'Fri', '', ''];

export function ConsistencyAndAchievements({
  consistencyGrid = [],
  heatmapWeeks = null,
  consistencyScore = 0,
  activeDaysLast30 = 0,
  achievements = [],
  xpPoints = 0,
  levelProgress = null,
  weeklyChallenges = [],
  gamificationEnabled = true,
}) {
  const unlockedCount = achievements.filter((a) => a.unlocked).length;
  const columns = heatmapWeeks?.columns || [];

  const [selectedDay, setSelectedDay] = useState(null);

  useEffect(() => {
    const allCells = columns.flatMap((c) => c.days || []).filter((d) => !d.isFuture);
    if (allCells.length > 0) {
      setSelectedDay(allCells[allCells.length - 1]);
    } else if (consistencyGrid.length > 0) {
      setSelectedDay(consistencyGrid[consistencyGrid.length - 1]);
    }
  }, [columns, consistencyGrid]);

  const lvl = levelProgress || {
    level: 1,
    rankTitle: 'Starter',
    totalXp: xpPoints,
    xpIntoLevel: xpPoints,
    xpForNextLevel: 150,
    progressPct: Math.min(100, Math.round((xpPoints / 150) * 100)),
  };

  return (
    <div className="grid grid-cols-1 gap-4 sm:gap-5 xl:grid-cols-12">
      {/* 12-Week Study Heatmap + Day Inspector */}
      <Card className={gamificationEnabled ? 'lg:col-span-5' : 'lg:col-span-12'}>
        <CardHeader
          action={
            <Badge variant="accent" size="md">
              {consistencyScore}% active (30d)
            </Badge>
          }
        >
          <div className="flex items-center gap-2">
            <Flame className="h-4 w-4 text-warning" />
            <CardTitle>Study Consistency Heatmap</CardTitle>
          </div>
          <CardDescription>
            {columns.length > 0
              ? `${heatmapWeeks.activeDays} active days (${Math.round((heatmapWeeks.totalMinutes || 0) / 60)}h total) across the last ${columns.length} weeks.`
              : `${activeDaysLast30} of the last 30 days had completed study time.`}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {columns.length > 0 ? (
            <div className="overflow-x-auto pb-2">
              <div className="inline-flex min-w-full flex-col gap-1.5">
                {/* Month Headers */}
                <div className="flex gap-1.5 pl-7 text-[10px] font-medium text-text-muted">
                  {columns.map((col) => (
                    <span key={col.weekKey} className="w-4 shrink-0 text-left sm:w-4.5">
                      {col.monthLabel}
                    </span>
                  ))}
                </div>

                {/* Weekday Rows x Week Columns */}
                <div className="flex items-start gap-1.5">
                  <div className="flex w-5.5 shrink-0 flex-col gap-1.5 pt-0.5 text-[10px] text-text-muted">
                    {ROW_DAY_LABELS.map((label, idx) => (
                      <span key={idx} className="h-4 leading-4 sm:h-4.5 sm:leading-4.5">
                        {label}
                      </span>
                    ))}
                  </div>

                  <div className="flex gap-1.5">
                    {columns.map((col) => (
                      <div key={col.weekKey} className="flex flex-col gap-1.5">
                        {(col.days || []).map((cell) => {
                          const isSelected = selectedDay?.dateStr === cell.dateStr;
                          return (
                            <button
                              key={cell.dateStr}
                              type="button"
                              disabled={cell.isFuture}
                              onClick={() => setSelectedDay(cell)}
                              aria-label={`${cell.label}: ${cell.minutes} minutes studied`}
                              aria-pressed={isSelected}
                              title={`${cell.label}: ${cell.minutes} min`}
                              className={cn(
                                'h-4 w-4 rounded-[3px] border transition-transform sm:h-4.5 sm:w-4.5',
                                cell.isFuture
                                  ? 'cursor-default border-border/40 bg-bg-subtle/40 opacity-30'
                                  : cn(
                                      'cursor-pointer hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1',
                                      LEVEL_CLASSES[cell.level] || LEVEL_CLASSES[0],
                                      isSelected && 'ring-2 ring-primary ring-offset-1'
                                    )
                              )}
                            />
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-10 gap-1.5 sm:gap-2">
              {consistencyGrid.map((cell) => (
                <button
                  key={cell.dateStr}
                  type="button"
                  onClick={() => setSelectedDay(cell)}
                  aria-label={`${cell.label}: ${cell.minutes} min`}
                  title={`${cell.label}: ${cell.minutes} min`}
                  className={cn(
                    'aspect-square rounded-md border transition-transform hover:scale-105',
                    LEVEL_CLASSES[cell.level] || LEVEL_CLASSES[0]
                  )}
                />
              ))}
            </div>
          )}

          {/* Selected Day Detail + Intensity Legend */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-bg-subtle/50 px-3 py-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-primary">
              <Calendar className="h-3.5 w-3.5 text-accent" />
              {selectedDay
                ? `${selectedDay.label}: ${selectedDay.minutes} min logged`
                : 'Select a day to inspect logged minutes'}
            </span>
            <div className="flex items-center gap-1 text-[11px] text-text-muted">
              <span>Less</span>
              {[0, 1, 2, 3, 4].map((level) => (
                <span
                  key={level}
                  className={cn(
                    'h-2.5 w-2.5 rounded-xs border',
                    LEVEL_CLASSES[level]
                  )}
                />
              ))}
              <span>More</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* XP Level, Weekly goals & Milestones */}
      {gamificationEnabled && (
        <Card className="overflow-hidden xl:col-span-7">
        <CardHeader
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="primary" size="sm">
                Lv.{lvl.level} · {lvl.rankTitle}
              </Badge>
              <Badge variant="accent" size="sm">
                {lvl.totalXp} XP
              </Badge>
              <Badge variant="success" size="sm">
                {unlockedCount}/{achievements.length} Unlocked
              </Badge>
            </div>
          }
        >
          <div className="flex items-center gap-2">
            <Award className="h-4 w-4 text-accent" />
            <CardTitle>Academic Level, Challenges &amp; Milestones</CardTitle>
          </div>
          <CardDescription>
            Earn XP from verified study sessions, completed tasks, and topic mastery.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          {/* Level Progress Bar */}
          <div className="rounded-xl border border-border bg-bg/70 p-3.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
                <TrendingUp className="h-3.5 w-3.5 text-accent" />
                Level {lvl.level}: {lvl.rankTitle}
              </span>
              <span className="tabular-nums font-medium text-text-secondary">
                {lvl.xpIntoLevel} / {lvl.xpForNextLevel} XP to Lv.{lvl.level + 1}
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-bg-subtle">
              <div
                className="h-full rounded-full bg-accent transition-all duration-300"
                style={{ width: `${lvl.progressPct}%` }}
              />
            </div>
          </div>

          {/* Weekly Personal Challenges */}
          {weeklyChallenges.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                <Target className="h-3.5 w-3.5 text-accent" />
                <span>This Week&apos;s Challenges</span>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {weeklyChallenges.map((ch) => (
                  <div
                    key={ch.id}
                    className={cn(
                      'rounded-xl border p-3',
                      ch.completed
                        ? 'border-success-border bg-success-soft/35'
                        : 'border-border bg-bg/60'
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-semibold text-primary">{ch.title}</p>
                      {ch.completed && (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-success" />
                      )}
                    </div>
                    <p className="mt-1 tabular-nums text-[11px] font-medium text-text-secondary">
                      {ch.detail}
                    </p>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-bg-subtle">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all duration-300',
                          ch.completed ? 'bg-success' : 'bg-accent'
                        )}
                        style={{ width: `${ch.progressPct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Milestones Grid */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {achievements.map((badge) => (
              <div
                key={badge.id}
                className={cn(
                  'flex items-start gap-3 rounded-xl border p-3 transition-colors',
                  badge.unlocked
                    ? 'border-success-border bg-success-soft/35'
                    : 'border-border bg-bg/60 opacity-80'
                )}
              >
                <div
                  className={cn(
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                    badge.unlocked
                      ? 'bg-success text-text-inverse'
                      : 'bg-bg-subtle text-text-muted'
                  )}
                >
                  {badge.unlocked ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <Lock className="h-4 w-4" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs font-semibold text-primary">
                      {badge.title}
                    </p>
                    <span className="shrink-0 tabular-nums text-[11px] font-medium text-text-muted">
                      {badge.progress}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-text-secondary">
                    {badge.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
      )}
    </div>
  );
}
