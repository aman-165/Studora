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
import { ResponsiveChartBox } from './ResponsiveChartBox';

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
      <Card className="min-w-0 overflow-hidden p-4 sm:p-6">
        <CardHeader className="pb-3 sm:pb-4">
          <CardTitle>Your week</CardTitle>
          <CardDescription>Daily hours logged across the past 7 days.</CardDescription>
        </CardHeader>
        <CardContent className="min-w-0">
          {!hasWeeklyData ? (
            <EmptyState
              icon={BarChart3}
              title="No weekly hours logged yet"
              description="Complete a Pomodoro sprint or study session to populate your weekly bar chart."
            />
          ) : (
            <ResponsiveChartBox className="h-52 sm:h-64" minHeight={208}>
              {({ isNarrow, isCompact }) => (
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart
                    data={weeklyChart}
                    margin={{
                      top: 10,
                      right: isNarrow ? 4 : 10,
                      left: 0,
                      bottom: 2,
                    }}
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
                      interval={0}
                      tickMargin={6}
                      tick={{
                        fill: '#64748B',
                        fontSize: isNarrow ? 10 : 12,
                      }}
                      tickFormatter={(value) =>
                        isNarrow && typeof value === 'string' && value.length > 3
                          ? value.slice(0, 3)
                          : value
                      }
                    />
                    <YAxis
                      width={isNarrow ? 30 : 36}
                      axisLine={false}
                      tickLine={false}
                      tickCount={isNarrow ? 4 : 5}
                      tick={{
                        fill: '#64748B',
                        fontSize: isNarrow ? 10 : 12,
                      }}
                      unit="h"
                    />
                    <Tooltip
                      content={<HoursTooltip />}
                      cursor={{ fill: '#F1F5F9' }}
                      allowEscapeViewBox={{ x: false, y: true }}
                      wrapperStyle={{
                        zIndex: 20,
                        maxWidth: '85vw',
                        pointerEvents: 'none',
                      }}
                    />
                    <Bar
                      dataKey="hours"
                      fill="#2563EB"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={isNarrow ? 24 : isCompact ? 30 : 36}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </ResponsiveChartBox>
          )}
        </CardContent>
      </Card>

      {/* Monthly Study Activity */}
      <Card className="min-w-0 overflow-hidden p-4 sm:p-6">
        <CardHeader className="pb-3 sm:pb-4">
          <CardTitle>30-Day Study Activity</CardTitle>
          <CardDescription>Daily focus trend over the last month.</CardDescription>
        </CardHeader>
        <CardContent className="min-w-0">
          {!hasMonthlyData ? (
            <EmptyState
              icon={TrendingUp}
              title="No 30-day trend data yet"
              description="As you log study sessions over the semester, your 30-day momentum curve appears here."
            />
          ) : (
            <ResponsiveChartBox className="h-52 sm:h-64" minHeight={208}>
              {({ isNarrow, isCompact }) => (
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <AreaChart
                    data={monthlyChart}
                    margin={{
                      top: 10,
                      right: isNarrow ? 6 : 12,
                      left: 0,
                      bottom: 2,
                    }}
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
                      tickMargin={6}
                      interval="preserveStartEnd"
                      minTickGap={isNarrow ? 36 : isCompact ? 28 : 22}
                      tick={{
                        fill: '#64748B',
                        fontSize: isNarrow ? 10 : 11,
                      }}
                    />
                    <YAxis
                      width={isNarrow ? 30 : 36}
                      axisLine={false}
                      tickLine={false}
                      tickCount={isNarrow ? 4 : 5}
                      tick={{
                        fill: '#64748B',
                        fontSize: isNarrow ? 10 : 12,
                      }}
                      unit="h"
                    />
                    <Tooltip
                      content={<HoursTooltip />}
                      allowEscapeViewBox={{ x: false, y: true }}
                      wrapperStyle={{
                        zIndex: 20,
                        maxWidth: '85vw',
                        pointerEvents: 'none',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="hours"
                      stroke="#2563EB"
                      strokeWidth={2}
                      activeDot={{
                        r: 5,
                        fill: '#2563EB',
                        stroke: '#FFFFFF',
                        strokeWidth: 2,
                      }}
                      fill="url(#studyAreaFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </ResponsiveChartBox>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
