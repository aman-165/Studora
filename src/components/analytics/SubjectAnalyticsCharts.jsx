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

  return (
    <div className="grid grid-cols-1 gap-4 sm:gap-5 xl:grid-cols-2">
      {/* Subject Time Distribution */}
      <Card className="overflow-hidden">
        <CardHeader>
          <CardTitle>Study time by subject</CardTitle>
          <CardDescription>
            Distribution of completed study minutes across your courses.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {subjectDistribution.length === 0 ? (
            <EmptyState
              icon={PieChartIcon}
              title="No subject hours logged yet"
              description="Complete a focus sprint or study session linked to a subject to see your distribution."
            />
          ) : (
            <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={subjectDistribution}
                      dataKey="minutes"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={2}
                    >
                      {subjectDistribution.map((entry) => (
                        <Cell
                          key={entry.id || entry.name}
                          fill={entry.color || '#4F46E5'}
                        />
                      ))}
                    </Pie>
                    <Tooltip content={<SubjectTimeTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-2">
                {subjectDistribution.map((item) => {
                  const sharePct =
                    totalMinutes > 0
                      ? Math.round((Number(item.minutes || 0) / totalMinutes) * 100)
                      : 0;
                  return (
                    <div
                      key={item.id || item.name}
                      className="flex items-center justify-between gap-2 rounded-lg border border-border bg-bg/60 px-3 py-2 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: item.color || '#4F46E5' }}
                        />
                        <span className="truncate font-medium text-primary">
                          {item.name}
                        </span>
                      </div>
                      <span className="shrink-0 tabular-nums text-text-secondary">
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
      <Card className="overflow-hidden">
        <CardHeader>
          <CardTitle>Syllabus progress by subject</CardTitle>
          <CardDescription>
            Completed topics compared against total tracked topics per subject.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {syllabusBreakdown.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="No subjects tracked yet"
              description="Add subjects and syllabus topics to monitor completion progress."
            />
          ) : (
            <div className="space-y-4">
              {syllabusBreakdown.map((item) => (
                <div key={item.id || item.name} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-semibold text-primary">
                      {item.name}
                    </span>
                    <span className="shrink-0 tabular-nums text-text-secondary">
                      {item.completedTopics}/{item.totalTopics} topics ·{' '}
                      {item.completionPercentage}%
                    </span>
                  </div>
                  <ProgressBar
                    value={item.completionPercentage}
                    customColor={item.color || '#4F46E5'}
                    size="sm"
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
