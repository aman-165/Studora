import { BookOpen, PieChart as PieChartIcon } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ProgressBar,
} from '@/components/common';
import { ResponsiveChartBox } from './ResponsiveChartBox';

function SubjectTimeTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-lg border border-border bg-surface px-3 py-2 text-xs shadow-md">
      <p className="font-semibold text-primary">{item.name}</p>
      <p className="mt-0.5 tabular-nums text-text-secondary">
        {item.hours} hrs ({item.minutes} min)
      </p>
    </div>
  );
}

export function SubjectAnalyticsCharts({
  subjectDistribution = [],
  syllabusBreakdown = [],
}) {
  const totalMinutes = subjectDistribution.reduce(
    (sum, item) => sum + Number(item.minutes || 0),
    0
  );
  const totalHoursLabel = (totalMinutes / 60).toFixed(1);

  return (
    <div className="grid grid-cols-1 gap-4 sm:gap-5 xl:grid-cols-2">
      {/* Subject Time Distribution */}
      <Card className="min-w-0 overflow-hidden p-4 sm:p-6">
        <CardHeader className="pb-3 sm:pb-4">
          <CardTitle>Study time by subject</CardTitle>
          <CardDescription>
            Distribution of completed study minutes across your courses.
          </CardDescription>
        </CardHeader>
        <CardContent className="min-w-0">
          {subjectDistribution.length === 0 ? (
            <EmptyState
              icon={PieChartIcon}
              title="No subject hours logged yet"
              description="Complete a focus sprint or study session linked to a subject to see your distribution."
            />
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-[200px_minmax(0,1fr)] md:items-center xl:grid-cols-[185px_minmax(0,1fr)]">
              <ResponsiveChartBox
                className="mx-auto h-48 w-full max-w-[210px] sm:h-52"
                minHeight={192}
              >
                {({ isNarrow }) => (
                  <>
                    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                      <PieChart>
                        <Pie
                          data={subjectDistribution}
                          dataKey="minutes"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={isNarrow ? 48 : 52}
                          outerRadius={isNarrow ? 72 : 78}
                          paddingAngle={2}
                        >
                          {subjectDistribution.map((entry) => (
                            <Cell
                              key={entry.id || entry.name}
                              fill={entry.color || '#4F46E5'}
                            />
                          ))}
                        </Pie>
                        <Tooltip
                          content={<SubjectTimeTooltip />}
                          allowEscapeViewBox={{ x: false, y: true }}
                          wrapperStyle={{
                            zIndex: 20,
                            maxWidth: '85vw',
                            pointerEvents: 'none',
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                      <span className="font-display text-lg font-bold tabular-nums text-primary">
                        {totalHoursLabel}h
                      </span>
                      <span className="text-[11px] font-medium text-text-muted">
                        Total
                      </span>
                    </div>
                  </>
                )}
              </ResponsiveChartBox>

              <div className="min-w-0 space-y-2">
                {subjectDistribution.map((item) => {
                  const sharePct =
                    totalMinutes > 0
                      ? Math.round((Number(item.minutes || 0) / totalMinutes) * 100)
                      : 0;
                  return (
                    <div
                      key={item.id || item.name}
                      className="flex items-start justify-between gap-3 rounded-lg border border-border bg-bg/60 px-3 py-2.5 text-xs"
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-2">
                        <span
                          className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: item.color || '#4F46E5' }}
                        />
                        <span className="break-words font-medium leading-snug text-primary">
                          {item.name}
                        </span>
                      </div>
                      <span className="shrink-0 whitespace-nowrap tabular-nums font-medium text-text-secondary">
                        {item.hours}h ({sharePct}%)
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Syllabus Progress Breakdown */}
      <Card className="min-w-0 overflow-hidden p-4 sm:p-6">
        <CardHeader className="pb-3 sm:pb-4">
          <CardTitle>Syllabus progress by subject</CardTitle>
          <CardDescription>
            Completed topics compared against total tracked topics per subject.
          </CardDescription>
        </CardHeader>
        <CardContent className="min-w-0">
          {syllabusBreakdown.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="No subjects tracked yet"
              description="Add subjects and syllabus topics to monitor completion progress."
            />
          ) : (
            <div className="divide-y divide-border/70">
              {syllabusBreakdown.map((item) => (
                <div
                  key={item.id || item.name}
                  className="space-y-2 py-3.5 first:pt-0 last:pb-0"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-1 items-start gap-2.5">
                      <span
                        className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: item.color || '#4F46E5' }}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="break-words text-sm font-semibold leading-snug text-primary">
                          {item.name}
                        </p>
                        <p className="mt-0.5 text-xs tabular-nums text-text-secondary">
                          {item.completedTopics}/{item.totalTopics} topics completed
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-md bg-bg-subtle px-2 py-0.5 text-xs font-semibold tabular-nums text-primary">
                      {item.completionPercentage}%
                    </span>
                  </div>
                  <ProgressBar
                    value={item.completionPercentage}
                    customColor={item.color || '#4F46E5'}
                    size="sm"
                    className="w-full"
                  />
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
