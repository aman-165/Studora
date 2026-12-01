import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
} from '@/components/common';

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;

  return (
    <div className="rounded-lg border border-border bg-surface px-3 py-2 text-xs shadow-md">
      <p className="font-semibold text-primary">{item.fullLabel}</p>
      <p className="mt-0.5 tabular-nums text-text-secondary">
        {item.hours} hrs ({item.minutes} min)
      </p>
    </div>
  );
}

export function StudyActivityChart({ data = [] }) {
  const totalMinutes = data.reduce((sum, d) => sum + (d.minutes || 0), 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Weekly Study Activity</CardTitle>
        <CardDescription>
          Completed focus and study hours over the last 7 days.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {totalMinutes === 0 ? (
          <EmptyState
            icon={BarChart3}
            title="No study hours logged this week"
            description="Complete a Pomodoro session or mark a study block finished to see your daily trend."
          />
        ) : (
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data}
                margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#E2E8F0"
                />
                <XAxis
                  dataKey="day"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#64748B', fontSize: 12 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  unit="h"
                />
                <Tooltip
                  content={<CustomTooltip />}
                  cursor={{ fill: '#F1F5F9' }}
                />
                <Bar
                  dataKey="hours"
                  fill="#2563EB"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={38}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
