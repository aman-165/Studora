import { Suspense, lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { PublicOnlyRoute } from '@/components/auth/PublicOnlyRoute';
import { PageLoader } from '@/components/common';
import { ROUTES } from '@/lib/constants';

// Public Pages (lazy-loaded for optimal bundle splitting)
const LandingPage = lazy(() => import('@/pages/public/LandingPage'));
const LoginPage = lazy(() => import('@/pages/public/LoginPage'));
const SignupPage = lazy(() => import('@/pages/public/SignupPage'));
const ForgotPasswordPage = lazy(() => import('@/pages/public/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('@/pages/public/ResetPasswordPage'));
const NotFoundPage = lazy(() => import('@/pages/public/NotFoundPage'));

// Protected App Pages
const DashboardPage = lazy(() => import('@/pages/dashboard/DashboardPage'));
const DocumentsPage = lazy(() => import('@/pages/dashboard/DocumentsPage'));
const SubjectsPage = lazy(() => import('@/pages/dashboard/SubjectsPage'));
const SubjectDetailsPage = lazy(() => import('@/pages/dashboard/SubjectDetailsPage'));
const SyllabusTrackerPage = lazy(() => import('@/pages/dashboard/SyllabusTrackerPage'));
const StudyPlannerPage = lazy(() => import('@/pages/dashboard/StudyPlannerPage'));
const TasksPage = lazy(() => import('@/pages/dashboard/TasksPage'));
const ExamsPage = lazy(() => import('@/pages/dashboard/ExamsPage'));
const AnalyticsPage = lazy(() => import('@/pages/dashboard/AnalyticsPage'));
const FocusTimerPage = lazy(() => import('@/pages/dashboard/FocusTimerPage'));
const StudyHistoryPage = lazy(() => import('@/pages/dashboard/StudyHistoryPage'));
const ProfilePage = lazy(() => import('@/pages/dashboard/ProfilePage'));
const SettingsPage = lazy(() => import('@/pages/dashboard/SettingsPage'));

function RouteSuspenseFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-bg">
      <PageLoader message="Loading STUDORA..." />
    </div>
  );
}

export default function AppRouter() {
  return (
    <Suspense fallback={<RouteSuspenseFallback />}>
      <Routes>
        {/* Public Routes */}
        <Route path={ROUTES.LANDING} element={<LandingPage />} />
        <Route path={ROUTES.FORGOT_PASSWORD} element={<ForgotPasswordPage />} />
        <Route path={ROUTES.RESET_PASSWORD} element={<ResetPasswordPage />} />

        {/* Public-Only Auth Routes */}
        <Route element={<PublicOnlyRoute />}>
          <Route path={ROUTES.LOGIN} element={<LoginPage />} />
          <Route path={ROUTES.SIGNUP} element={<SignupPage />} />
        </Route>

        {/* Protected App Routes */}
        <Route element={<ProtectedRoute />}>
          <Route path={ROUTES.DASHBOARD} element={<DashboardPage />} />
          <Route path={ROUTES.SUBJECTS} element={<SubjectsPage />} />
          <Route path={ROUTES.SUBJECT_DETAILS} element={<SubjectDetailsPage />} />
          <Route path={ROUTES.SYLLABUS} element={<SyllabusTrackerPage />} />
          <Route path={ROUTES.DOCUMENTS} element={<DocumentsPage />} />
          <Route path={ROUTES.PLANNER} element={<StudyPlannerPage />} />
          <Route path={ROUTES.TASKS} element={<TasksPage />} />
          <Route path={ROUTES.EXAMS} element={<ExamsPage />} />
          <Route path={ROUTES.ANALYTICS} element={<AnalyticsPage />} />
          <Route path={ROUTES.FOCUS} element={<FocusTimerPage />} />
          <Route path={ROUTES.HISTORY} element={<StudyHistoryPage />} />
          <Route path={ROUTES.PROFILE} element={<ProfilePage />} />
          <Route path={ROUTES.SETTINGS} element={<SettingsPage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}
