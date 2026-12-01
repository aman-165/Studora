import { useEffect, useState } from 'react';
import {
  Building2,
  Calendar,
  CheckCircle2,
  GraduationCap,
  Mail,
  Save,
  User,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  SkeletonCard,
} from '@/components/common';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { DashboardLayout } from '@/layouts/DashboardLayout';

export default function ProfilePage() {
  const { user, profile, loading, updateProfile } = useAuth();
  const toast = useToast();

  const [formData, setFormData] = useState({
    full_name: '',
    university: '',
    course: '',
    semester: '',
  });
  const [nameError, setNameError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (profile || user) {
      setFormData({
        full_name:
          profile?.full_name || user?.user_metadata?.full_name || '',
        university: profile?.university || '',
        course: profile?.course || '',
        semester: profile?.semester || '',
      });
    }
  }, [profile, user]);

  const handleChange = (field) => (event) => {
    const value = event.target.value;
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (field === 'full_name' && nameError) {
      setNameError('');
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!formData.full_name.trim()) {
      setNameError('Full name cannot be empty.');
      return;
    }

    setIsSaving(true);
    try {
      await updateProfile({
        full_name: formData.full_name.trim(),
        university: formData.university.trim(),
        course: formData.course.trim(),
        semester: formData.semester.trim(),
      });
      toast.success('Profile saved', 'Your academic details have been updated.');
    } catch (error) {
      toast.error(
        'Update failed',
        error?.message || 'Could not save your profile changes.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const displayName =
    formData.full_name || profile?.full_name || user?.email || 'Student';
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

  const joinedDate = profile?.created_at || user?.created_at;

  return (
    <DashboardLayout
      title="Your profile"
      subtitle="Keep your account and academic details up to date so STUDORA feels like your own study space."
    >
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:gap-5 xl:grid-cols-3">
          <SkeletonCard lines={4} />
          <SkeletonCard lines={5} className="lg:col-span-2" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:gap-5 xl:grid-cols-3">
          {/* Summary Card */}
          <Card className="h-fit overflow-hidden">
            <CardContent className="flex flex-col items-center text-center">
              <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-primary font-display text-2xl font-bold text-text-inverse shadow-sm ring-4 ring-bg-subtle">
                {initials || 'ST'}
              </div>
              <h2 className="mt-4 font-display text-lg font-bold text-primary">
                {displayName}
              </h2>
              <p className="mt-0.5 break-all text-sm text-text-secondary">
                {user?.email}
              </p>
              <p className="mt-2 max-w-xs text-xs leading-relaxed text-text-muted">
                This is how your profile appears across your study workspace.
              </p>

              <div className="mt-3 flex flex-wrap justify-center gap-2">
                {formData.semester && (
                  <Badge variant="accent">{formData.semester}</Badge>
                )}
                <Badge variant="success" dot>
                  Account active
                </Badge>
              </div>

              <div className="mt-6 w-full space-y-2.5 border-t border-border pt-4 text-left text-xs text-text-secondary">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-text-muted">
                    <Building2 className="h-3.5 w-3.5" />
                    University
                  </span>
                  <span className="truncate font-medium text-primary">
                    {formData.university || 'Not set'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-text-muted">
                    <GraduationCap className="h-3.5 w-3.5" />
                    Course
                  </span>
                  <span className="truncate font-medium text-primary">
                    {formData.course || 'Not set'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-text-muted">
                    <Calendar className="h-3.5 w-3.5" />
                    Member since
                  </span>
                  <span className="font-medium text-primary">
                    {joinedDate
                      ? new Date(joinedDate).toLocaleDateString()
                      : 'Active'}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Edit Form Card */}
          <Card className="overflow-hidden xl:col-span-2">
            <CardHeader>
              <CardTitle>About you</CardTitle>
              <CardDescription>
                Add a few details about your studies. You can update them whenever your semester or program changes.
              </CardDescription>
            </CardHeader>

            <CardContent>
              <form onSubmit={handleSubmit} noValidate className="space-y-4 sm:space-y-5">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input
                    label="Your name"
                    required
                    leftIcon={User}
                    placeholder="Your full name"
                    value={formData.full_name}
                    onChange={handleChange('full_name')}
                    error={nameError}
                  />

                  <Input
                    label="Email"
                    type="email"
                    disabled
                    leftIcon={Mail}
                    value={user?.email || ''}
                    helperText="Your login email cannot be changed here."
                  />
                </div>

                <Input
                  label="University or college"
                  leftIcon={Building2}
                  placeholder="Enter your university or college"
                  value={formData.university}
                  onChange={handleChange('university')}
                />

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input
                    label="Course or program"
                    leftIcon={GraduationCap}
                    placeholder="e.g. MCA, B.Tech Computer Science"
                    value={formData.course}
                    onChange={handleChange('course')}
                  />

                  <Input
                    label="Current semester"
                    leftIcon={CheckCircle2}
                    placeholder="e.g. Semester 3"
                    value={formData.semester}
                    onChange={handleChange('semester')}
                  />
                </div>

                <div className="flex justify-end border-t border-border pt-4">
                  <Button
                    type="submit"
                    variant="accent"
                    leftIcon={Save}
                    isLoading={isSaving}
                  >
                    Save Changes
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </DashboardLayout>
  );
}
