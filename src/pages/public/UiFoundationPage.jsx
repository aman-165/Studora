import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  BookOpen,
  CheckCircle2,
  MoreVertical,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  Dropdown,
  EmptyState,
  ErrorState,
  Input,
  LoadingSpinner,
  Modal,
  ProgressBar,
  Select,
  SkeletonCard,
  SkeletonList,
  Textarea,
} from '@/components/common';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { useToast } from '@/hooks/useToast';
import { DIFFICULTY_LEVELS, PRIORITY_LEVELS } from '@/lib/constants';
import { getRouteMeta } from '@/lib/navigation';

export default function UiFoundationPage() {
  const { pathname } = useLocation();
  const routeMeta = getRouteMeta(pathname);
  const toast = useToast();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [showSkeleton, setShowSkeleton] = useState(false);
  const [progressValue, setProgressValue] = useState(64);
  const [searchQuery, setSearchQuery] = useState('');
  const [passwordValue, setPasswordValue] = useState('StudyPlan#2026');
  const [selectedDifficulty, setSelectedDifficulty] = useState('Medium');
  const [notesValue, setNotesValue] = useState('');
  const [modalSubjectName, setModalSubjectName] = useState('');
  const [modalError, setModalError] = useState('');

  const handleModalSubmit = (event) => {
    event.preventDefault();
    if (!modalSubjectName.trim()) {
      setModalError('Please enter a subject name to validate the modal form.');
      return;
    }
    setModalError('');
    setIsModalOpen(false);
    toast.success(
      'Modal validation passed',
      `"${modalSubjectName.trim()}" validated cleanly with zero browser alerts.`
    );
    setModalSubjectName('');
  };

  const rightAside = (
    <div className="space-y-4">
      <Card padding="compact">
        <CardHeader className="pb-3">
          <CardTitle>Phase 2 Shell Status</CardTitle>
          <CardDescription>
            Optional right-side widget slot for desktop (`xl:w-80`).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-text-secondary">Active Route</span>
            <Badge variant="accent" dot>
              {pathname}
            </Badge>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-text-secondary">Navigation</span>
            <Badge variant="success">Responsive</Badge>
          </div>
          <ProgressBar
            label="UI Kit Readiness"
            value={100}
            variant="success"
            showPercentage
            size="sm"
          />
        </CardContent>
      </Card>

      <Card padding="compact">
        <CardHeader className="pb-2">
          <CardTitle>Responsive Breakpoints</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-xs text-text-secondary">
          <div className="flex justify-between">
            <span>Desktop (1440px / 1024px)</span>
            <span className="font-medium text-primary">Sidebar + Aside</span>
          </div>
          <div className="flex justify-between">
            <span>Tablet (768px)</span>
            <span className="font-medium text-primary">Slide Drawer</span>
          </div>
          <div className="flex justify-between">
            <span>Mobile (425px / 375px)</span>
            <span className="font-medium text-primary">Bottom Bar + Drawer</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );

  return (
    <DashboardLayout
      title={pathname === '/' ? 'UI Foundation' : routeMeta.title}
      subtitle={routeMeta.description}
      rightAside={rightAside}
      rightActions={
        <Button
          variant="accent"
          size="sm"
          leftIcon={Plus}
          onClick={() => setIsModalOpen(true)}
        >
          Open Modal
        </Button>
      }
    >
      <div className="space-y-6">
        {/* Phase Banner */}
        <Card>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="accent" dot>
                  Phase 2 — UI Foundation
                </Badge>
                <Badge variant="neutral">Route: {pathname}</Badge>
              </div>
              <h2 className="font-display text-lg font-bold text-primary sm:text-xl">
                Reusable Component System & Responsive Shell
              </h2>
              <p className="text-sm text-text-secondary">
                All navigation links, form inputs, modals, confirmation dialogs,
                dropdowns, skeletons, and toast notifications are wired and interactive.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <Button
                variant="outline"
                size="sm"
                leftIcon={Bell}
                onClick={() =>
                  toast.success(
                    'Study goal updated',
                    'Toast notifications support success, warning, danger, and info.'
                  )
                }
              >
                Trigger Toast
              </Button>
              <Button
                variant="primary"
                size="sm"
                leftIcon={Sparkles}
                onClick={() => setIsModalOpen(true)}
              >
                Test Modal
              </Button>
            </div>
          </div>
        </Card>

        {/* Buttons, Badges & Dropdowns */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Buttons & Touch Targets</CardTitle>
              <CardDescription>
                Consistent height, loading states, and subtle Framer Motion press feedback.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-2.5">
                <Button variant="primary" size="sm">
                  Primary
                </Button>
                <Button variant="accent" size="sm" leftIcon={Plus}>
                  Accent
                </Button>
                <Button variant="secondary" size="sm">
                  Secondary
                </Button>
                <Button variant="outline" size="sm">
                  Outline
                </Button>
                <Button variant="ghost" size="sm">
                  Ghost
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  leftIcon={Trash2}
                  onClick={() => setIsConfirmOpen(true)}
                >
                  Confirm Delete
                </Button>
                <Button variant="accent" size="sm" isLoading>
                  Saving
                </Button>
              </div>

              <div className="border-t border-border pt-4">
                <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-text-muted">
                  Status & Priority Badges
                </p>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="danger" dot>
                    Critical Priority
                  </Badge>
                  <Badge variant="warning" dot>
                    Needs Revision
                  </Badge>
                  <Badge variant="accent" dot>
                    In Progress
                  </Badge>
                  <Badge variant="success" dot>
                    Completed
                  </Badge>
                  <Badge variant="neutral">Not Started</Badge>
                  <Badge variant="primary">Semester 6</Badge>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Form Primitives */}
          <Card>
            <CardHeader
              action={
                <Dropdown
                  trigger={
                    <Button variant="outline" size="sm" leftIcon={MoreVertical}>
                      Menu
                    </Button>
                  }
                  items={[
                    {
                      label: 'Show Info Toast',
                      icon: Bell,
                      onClick: () =>
                        toast.info('Dropdown action', 'Executed cleanly.'),
                    },
                    {
                      label: 'Show Warning Toast',
                      icon: AlertTriangle,
                      onClick: () =>
                        toast.warning(
                          'Exam approaching',
                          'Algorithms exam is in 4 days.'
                        ),
                    },
                    { divider: true },
                    {
                      label: 'Open Confirm Dialog',
                      icon: Trash2,
                      danger: true,
                      onClick: () => setIsConfirmOpen(true),
                    },
                  ]}
                />
              }
            >
              <CardTitle>Form Inputs & Select</CardTitle>
              <CardDescription>
                Accessible labels, icons, validation states, and password toggle.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3.5">
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <Input
                  label="Search Subjects"
                  placeholder="e.g. Operating Systems"
                  leftIcon={Search}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                <Select
                  label="Difficulty Level"
                  options={DIFFICULTY_LEVELS}
                  value={selectedDifficulty}
                  onChange={(e) => setSelectedDifficulty(e.target.value)}
                />
              </div>
              <Input
                label="Password Visibility Toggle"
                type="password"
                showPasswordToggle
                value={passwordValue}
                onChange={(e) => setPasswordValue(e.target.value)}
                error={
                  passwordValue.length < 6
                    ? 'Password must be at least 6 characters.'
                    : ''
                }
              />
              <Textarea
                label="Study Notes"
                rows={2}
                placeholder="Write quick topic reminders..."
                value={notesValue}
                onChange={(e) => setNotesValue(e.target.value)}
              />
            </CardContent>
          </Card>
        </div>

        {/* Progress, Loading, Skeletons & Empty/Error States */}
        <Card>
          <CardHeader
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowSkeleton((prev) => !prev)}
              >
                {showSkeleton ? 'Show Loaded View' : 'Preview Skeletons'}
              </Button>
            }
          >
            <CardTitle>Progress Bars, Skeletons & State Feedback</CardTitle>
            <CardDescription>
              Every future page uses unified loading, empty, error, and progress primitives.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-3 rounded-xl border border-border bg-bg p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-primary">
                  Interactive Syllabus Progress
                </span>
                <div className="flex gap-1.5">
                  {[25, 64, 100].map((pct) => (
                    <Button
                      key={pct}
                      variant={progressValue === pct ? 'accent' : 'outline'}
                      size="sm"
                      onClick={() => setProgressValue(pct)}
                    >
                      {pct}%
                    </Button>
                  ))}
                </div>
              </div>
              <ProgressBar
                label="Computer Networks — Overall Completion"
                value={progressValue}
                variant={
                  progressValue >= 80
                    ? 'success'
                    : progressValue >= 50
                      ? 'accent'
                      : 'warning'
                }
                showPercentage
              />
            </div>

            {showSkeleton ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <SkeletonCard lines={3} />
                <SkeletonList count={2} />
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <EmptyState
                  icon={BookOpen}
                  title="No study tasks added yet"
                  description="Reusable empty state guides students to create their first item."
                  actionLabel="Open Modal Demo"
                  onAction={() => setIsModalOpen(true)}
                />
                <ErrorState
                  title="Sample recoverable error state"
                  description="Displays clear feedback and a retry trigger when requests fail."
                  onRetry={() =>
                    toast.info('Retry clicked', 'Refetch handler triggered cleanly.')
                  }
                />
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
              <LoadingSpinner size="sm" label="Inline spinner ready" />
              <div className="flex items-center gap-2 text-xs text-success">
                <CheckCircle2 className="h-4 w-4" />
                <span>Zero browser alert() or confirm() dialogs</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Modal Demo */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setModalError('');
        }}
        title="Sample Form Modal"
        description="Demonstrates keyboard Escape close, backdrop dismissal, and inline validation."
        footer={
          <>
            <Button variant="outline" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="phase2-modal-form" variant="accent">
              Validate & Save
            </Button>
          </>
        }
      >
        <form
          id="phase2-modal-form"
          onSubmit={handleModalSubmit}
          className="space-y-4"
        >
          <Input
            label="Subject Name"
            required
            placeholder="e.g. Database Management Systems"
            value={modalSubjectName}
            onChange={(e) => {
              setModalSubjectName(e.target.value);
              if (modalError) setModalError('');
            }}
            error={modalError}
          />
          <Select
            label="Priority Category"
            options={PRIORITY_LEVELS}
            defaultValue="High"
          />
        </form>
      </Modal>

      {/* Confirm Dialog Demo */}
      <ConfirmDialog
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={() => {
          setIsConfirmOpen(false);
          toast.error(
            'Confirmed action',
            'Destructive actions use ConfirmDialog instead of window.confirm().'
          );
        }}
        title="Delete sample item?"
        description="This custom ConfirmDialog replaces native browser confirm() prompts across the platform."
        confirmLabel="Yes, Delete"
      />
    </DashboardLayout>
  );
}
