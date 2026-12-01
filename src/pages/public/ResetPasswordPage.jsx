import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Lock } from 'lucide-react';
import { Button, Input } from '@/components/common';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { AuthLayout } from '@/layouts/AuthLayout';
import { ROUTES } from '@/lib/constants';
import { authService } from '@/services/authService';

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { isAuthenticated, isPasswordRecovery, clearPasswordRecovery, isConfigured } =
    useAuth();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const canReset = isAuthenticated || isPasswordRecovery;

  const validate = () => {
    const errors = {};
    if (!password) {
      errors.password = 'New password is required.';
    } else if (password.length < 8) {
      errors.password = 'Password must be at least 8 characters.';
    }

    if (!confirmPassword) {
      errors.confirmPassword = 'Confirm your new password.';
    } else if (confirmPassword !== password) {
      errors.confirmPassword = 'Passwords do not match.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');

    if (!validate()) return;

    setIsSubmitting(true);
    try {
      await authService.updatePassword(password);
      clearPasswordRecovery();
      toast.success(
        'Password updated',
        'Your new password is active. Continuing to your workspace.'
      );
      navigate(ROUTES.DASHBOARD, { replace: true });
    } catch (error) {
      setFormError(
        error?.message || 'Unable to update password. Request a new reset link.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Set a new password"
      subtitle="Choose a strong password for your STUDORA account."
      footer={
        <Link
          to={ROUTES.LOGIN}
          className="font-semibold text-accent hover:underline"
        >
          Back to Sign In
        </Link>
      }
    >
      {!canReset ? (
        <div className="space-y-4">
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-warning-border bg-warning-soft p-3 text-xs leading-relaxed text-text"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
            <span>
              Open this page from the password reset link sent to your email so
              your recovery session is active.
            </span>
          </div>
          <Link to={ROUTES.FORGOT_PASSWORD}>
            <Button variant="accent" fullWidth>
              Request Password Reset
            </Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-danger-border bg-danger-soft p-3 text-xs font-medium text-danger"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <Input
            label="New Password"
            type="password"
            required
            showPasswordToggle
            autoComplete="new-password"
            placeholder="At least 8 characters"
            leftIcon={Lock}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (fieldErrors.password) {
                setFieldErrors((prev) => ({ ...prev, password: '' }));
              }
            }}
            error={fieldErrors.password}
          />

          <Input
            label="Confirm New Password"
            type="password"
            required
            showPasswordToggle
            autoComplete="new-password"
            placeholder="Re-enter your new password"
            leftIcon={Lock}
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              if (fieldErrors.confirmPassword) {
                setFieldErrors((prev) => ({ ...prev, confirmPassword: '' }));
              }
            }}
            error={fieldErrors.confirmPassword}
          />

          <Button
            type="submit"
            variant="accent"
            size="lg"
            fullWidth
            isLoading={isSubmitting}
            disabled={!isConfigured}
            rightIcon={ArrowRight}
          >
            Update Password
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
