import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import {
  CheckCircle2,
  Clock,
  Flame,
  History,
  ListChecks,
  Timer,
} from 'lucide-react';
import {
  ConsistencyAndAchievements,
  StudyInsightsCard,
  SubjectAnalyticsCharts,
  WeeklyMonthlyCharts,
} from '@/components/analytics';
import {
  Button,
  ErrorState,
  PageHeader,
  SkeletonCard,
} from '@/components/common';
import { StatCard } from '@/components/dashboard';
import { useAuth } from '@/hooks/useAuth';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { ROUTES } from '@/lib/constants';
import { fetchAnalyticsWorkspace } from '@/services/analyticsService';
import { getGamificationEnabled } from '@/utils/gamificationAndWidgets';

export default function AnalyticsPage() {
  const { user, profile } = useAuth();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAnalytics = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setError('');
    try {
      const result = await fetchAnalyticsWorkspace(
        user.id,
        profile?.weekly_study_goal_hours || 18
      );
      setData(result);
    } catch (err) {
      setError(err?.message || 'Unable to load analytics.');
    } finally {
      setLoading(false);
    }
  }, [user?.id, profile?.weekly_study_goal_hours]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  return (
    <DashboardLayout
      title="Progress"
      subtitle="See your progress at a glance, celebrate what is working, and find your next improvement."
    >
      {loading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-5">
            <SkeletonCard lines={2} />
            <SkeletonCard lines={2} />
            <SkeletonCard lines={2} />
            <SkeletonCard lines={2} />
            <SkeletonCard lines={2} />
          </div>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <SkeletonCard lines={6} />
            <SkeletonCard lines={6} />
          </div>
        </div>
      ) : error ? (
        <ErrorState
          title="Could not load analytics"
          description={error}
          onRetry={loadAnalytics}
        />
      ) : (
        <div className="space-y-5 sm:space-y-6">
          <PageHeader
            title="Your learning progress"
            description="Your study journey, made easy to understand. See how far you have come and what to focus on next."
            actions={
              <Link to={ROUTES.HISTORY}>
                <Button variant="outline" size="sm" leftIcon={History}>
                  Study history
                </Button>
              </Link>
            }
          />
          {/* KPI Grid */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            <StatCard
              index={0}
              label="Time studied"
              value={`${data.kpis.totalStudyHours}h`}
              subtext={`Across ${data.kpis.totalCompletedSessions} completed sessions`}
              icon={Clock}
              tone="primary"
            />
            <StatCard
              index={1}
              label="This week"
              value={`${data.kpis.weeklyStudyHours}h`}
              progress={Math.min(
                100,
                Math.round(
                  (data.kpis.weeklyStudyHours / data.kpis.weeklyGoalHours) * 100
                )
              )}
              subtext={`Weekly goal: ${data.kpis.weeklyGoalHours}h · ${data.kpis.monthlyStudyHours}h this month`}
              icon={Flame}
              tone="accent"
            />
            <StatCard
              index={2}
              label="Syllabus progress"
              value={`${data.kpis.overallSyllabusPct}%`}
              progress={data.kpis.overallSyllabusPct}
              subtext={`${data.kpis.completedTopics} of ${data.kpis.totalTopics} topics completed`}
              icon={ListChecks}
              tone="success"
            />
            <StatCard
              index={3}
              label="Focus sessions"
              value={data.kpis.focusSessionsCompleted}
              subtext={`${data.kpis.currentStreak}-day streak · Best: ${data.kpis.longestStreak} days`}
              icon={Timer}
              tone="warning"
            />
            <StatCard
              index={4}
              label="Tasks finished"
              value={`${data.kpis.tasksCompleted}/${data.kpis.totalTasks}`}
              subtext={`${data.kpis.xpPoints} XP earned`}
              icon={CheckCircle2}
              tone="success"
            />
          </div>

          {/* Actionable Study Insights */}
          <StudyInsightsCard insights={data.insights} />

          {/* Weekly & Monthly Charts */}
          <WeeklyMonthlyCharts
            weeklyChart={data.weeklyChart}
            monthlyChart={data.monthlyChart}
          />

          {/* Subject Distribution & Syllabus Progress */}
          <SubjectAnalyticsCharts
            subjectDistribution={data.subjectDistribution}
            syllabusBreakdown={data.syllabusBreakdown}
          />

          {/* Consistency Heatmap, Level Progress & Achievement Milestones */}
          <ConsistencyAndAchievements
            consistencyGrid={data.consistencyGrid}
            heatmapWeeks={data.heatmapWeeks}
            consistencyScore={data.kpis.consistencyScore}
            activeDaysLast30={data.kpis.activeDaysLast30}
            achievements={data.achievements}
            xpPoints={data.kpis.xpPoints}
            levelProgress={data.levelProgress}
            weeklyChallenges={data.weeklyChallenges}
            gamificationEnabled={getGamificationEnabled(user?.id)}
          />
        </div>
      )}
    </DashboardLayout>
  );
}
