import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, TrendingUp } from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
} from '@/components/common';

function HoursTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-lg border border-border bg-surface px-3 py-2 text-xs shadow-md">
      <p className="font-semibold text-primary">{item.fullLabel || label}</p>
      <p className="mt-0.5 tabular-nums text-text-secondary">
        {item.hours} hrs ({item.minutes} min)
      </p>
    </div>
  );
}

export function WeeklyMonthlyCharts({ weeklyChart = [], monthlyChart = [] }) {
  const hasWeeklyData = weeklyChart.some((d) => d.minutes > 0);
  const hasMonthlyData = monthlyChart.some((d) => d.minutes > 0);

  return (
    <div className="grid grid-cols-1 gap-4 sm:gap-5 xl:grid-cols-2">
      {/* Your week */}
      <Card className="overflow-hidden">
        <CardHeader>
          <CardTitle>Your week</CardTitle>
          <CardDescription>Daily hours logged across the past 7 days.</CardDescription>
        </CardHeader>
        <CardContent>
          {!hasWeeklyData ? (
            <EmptyState
              icon={BarChart3}
              title="No weekly hours logged yet"
              description="Complete a Pomodoro sprint or study session to populate your weekly bar chart."
            />
          ) : (
            <div className="h-56 w-full sm:h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={weeklyChart}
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
                    content={<HoursTooltip />}
                    cursor={{ fill: '#F1F5F9' }}
                  />
                  <Bar
                    dataKey="hours"
                    fill="#2563EB"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={36}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Monthly Study Activity */}
      <Card className="overflow-hidden">
        <CardHeader>
          <CardTitle>30-Day Study Activity</CardTitle>
          <CardDescription>Daily focus trend over the last month.</CardDescription>
        </CardHeader>
        <CardContent>
          {!hasMonthlyData ? (
            <EmptyState
              icon={TrendingUp}
              title="No 30-day trend data yet"
              description="As you log study sessions over the semester, your 30-day momentum curve appears here."
            />
          ) : (
            <div className="h-56 w-full sm:h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={monthlyChart}
                  margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="studyAreaFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563EB" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#2563EB" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#E2E8F0"
                  />
                  <XAxis
                    dataKey="date"
                    axisLine={false}
                    tickLine={false}
                    interval={5}
                    tick={{ fill: '#64748B', fontSize: 11 }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#64748B', fontSize: 12 }}
                    unit="h"
                  />
                  <Tooltip content={<HoursTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="hours"
                    stroke="#2563EB"
                    strokeWidth={2}
                    fill="url(#studyAreaFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
