import {
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckSquare,
  Clock,
  FolderOpen,
  GraduationCap,
  History,
  LayoutDashboard,
  ListChecks,
  Settings,
  User,
} from 'lucide-react';
import { ROUTES } from '@/lib/constants';

export const NAV_GROUPS = [
  {
    label: 'Workspace',
    items: [
      {
        label: 'Overview',
        to: ROUTES.DASHBOARD,
        icon: LayoutDashboard,
        description: 'Your daily academic command center and recommended next step.',
      },
      {
        label: 'Subjects',
        to: ROUTES.SUBJECTS,
        icon: BookOpen,
        description: 'Manage courses, syllabuses, units, and learning materials.',
      },
      {
        label: 'Study Planner',
        to: ROUTES.PLANNER,
        icon: CalendarDays,
        description: 'Plan daily and weekly study sessions and adapt to misses.',
      },
      {
        label: 'Tasks',
        to: ROUTES.TASKS,
        icon: CheckSquare,
        description: 'Track assignments, revision sets, and mock tests.',
      },
      {
        label: 'Exams',
        to: ROUTES.EXAMS,
        icon: GraduationCap,
        description: 'Monitor exam countdowns, readiness, and past papers.',
      },
      {
        label: 'Focus',
        to: ROUTES.FOCUS,
        icon: Clock,
        description: 'Calm, distraction-free Pomodoro study sessions.',
      },
    ],
  },
  {
    label: 'Insights & Library',
    items: [
      {
        label: 'Progress',
        to: ROUTES.ANALYTICS,
        icon: BarChart3,
        description: 'Review study time, consistency, weak areas, and milestones.',
      },
      {
        label: 'Learning Library',
        to: ROUTES.DOCUMENTS,
        icon: FolderOpen,
        description: 'Browse uploaded syllabuses, notes, assignments, and papers.',
      },
      {
        label: 'History',
        to: ROUTES.HISTORY,
        icon: History,
        description: 'Browse completed study sessions and learning timeline.',
      },
      {
        label: 'Settings',
        to: ROUTES.SETTINGS,
        icon: Settings,
        description: 'Profile, study goals, theme, notifications, and backups.',
      },
    ],
  },
];

export const MOBILE_BOTTOM_NAV = [
  { label: 'Overview', to: ROUTES.DASHBOARD, icon: LayoutDashboard },
  { label: 'Subjects', to: ROUTES.SUBJECTS, icon: BookOpen },
  { label: 'Planner', to: ROUTES.PLANNER, icon: CalendarDays },
  { label: 'Focus', to: ROUTES.FOCUS, icon: Clock },
  { label: 'Tasks', to: ROUTES.TASKS, icon: CheckSquare },
];

export function getRouteMeta(pathname) {
  for (const group of NAV_GROUPS) {
    for (const item of group.items) {
      if (pathname === item.to || pathname.startsWith(`${item.to}/`)) {
        return {
          title: item.label,
          description: item.description,
        };
      }
    }
  }

  return {
    title: 'UI Foundation',
    description: 'Reusable component system and responsive application shell.',
  };
}
