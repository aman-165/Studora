import { AlertTriangle, Lightbulb, Sparkles, TrendingUp } from 'lucide-react';
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/common';
import { cn } from '@/utils/cn';

const TONE_STYLES = {
  success: {
    box: 'border-success-border bg-success-soft/45',
    icon: 'bg-success text-text-inverse',
    Icon: TrendingUp,
  },
  warning: {
    box: 'border-warning-border bg-warning-soft/45',
    icon: 'bg-warning text-text-inverse',
    Icon: AlertTriangle,
  },
  danger: {
    box: 'border-danger-border bg-danger-soft/45',
    icon: 'bg-danger text-text-inverse',
    Icon: AlertTriangle,
  },
  accent: {
    box: 'border-accent-border bg-accent-soft/45',
    icon: 'bg-accent text-text-inverse',
    Icon: Sparkles,
  },
  neutral: {
    box: 'border-border bg-bg/70',
    icon: 'bg-primary text-text-inverse',
    Icon: Lightbulb,
  },
};

export function StudyInsightsCard({ insights = [] }) {
  return (
    <Card className="overflow-hidden">
      <CardHeader
        action={
          <Badge variant="accent" size="sm">
            Personal insights
          </Badge>
        }
      >
        <div className="flex items-center gap-2">
          <Lightbulb className="h-4.5 w-4.5 text-accent" />
          <CardTitle>Actionable Study Insights</CardTitle>
        </div>
        <CardDescription>
          Observations computed directly from your study sessions, syllabus
          progress, and exam dates.
        </CardDescription>
      </CardHeader>

      <CardContent>
        {insights.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-xs text-text-muted sm:text-sm">
            Log a few study sessions and add subjects to unlock personalized
            weekly trend and balance insights.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {insights.map((item) => {
              const style = TONE_STYLES[item.tone] || TONE_STYLES.neutral;
              const Icon = style.Icon;
              return (
                <div
                  key={item.id}
                  className={cn(
                    'flex items-start gap-3 rounded-2xl border p-3.5 transition-colors',
                    style.box
                  )}
                >
                  <div
                    className={cn(
                      'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                      style.icon
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-xs font-semibold text-primary sm:text-sm">
                      {item.title}
                    </p>
                    <p className="text-xs leading-relaxed text-text-secondary">
                      {item.detail}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
