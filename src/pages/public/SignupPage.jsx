import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Lock,
  Mail,
  User,
} from 'lucide-react';
import { Button, Input } from '@/components/common';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { AuthLayout } from '@/layouts/AuthLayout';
import { ROUTES } from '@/lib/constants';
import { authService } from '@/services/authService';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function SignupPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { isConfigured } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false);

  const validate = () => {
    const errors = {};

    if (!fullName.trim()) {
      errors.fullName = 'Full name is required.';
    } else if (fullName.trim().length < 2) {
      errors.fullName = 'Full name must be at least 2 characters.';
    }

    if (!email.trim()) {
      errors.email = 'Email address is required.';
    } else if (!EMAIL_REGEX.test(email.trim())) {
      errors.email = 'Enter a valid email address.';
    }

    if (!password) {
      errors.password = 'Password is required.';
    } else if (password.length < 8) {
      errors.password = 'Password must be at least 8 characters.';
    }

    if (!confirmPassword) {
      errors.confirmPassword = 'Please confirm your password.';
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
      const data = await authService.signUp({ fullName, email, password });

      if (data.session) {
        toast.success(
          'Account created',
          'Your student profile is ready. Welcome to STUDORA!'
        );
        navigate(ROUTES.DASHBOARD, { replace: true });
      } else if (data.user?.identities?.length === 0) {
        setFormError(
          'This email may already be registered. Please log in or reset your password.'
        );
      } else {
        setAwaitingConfirmation(true);
        toast.info(
          'Verify your email',
          'We sent a confirmation link to your inbox.'
        );
      }
    } catch (error) {
      setFormError(
        error?.message || 'Unable to create your account. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (awaitingConfirmation) {
    return (
      <AuthLayout
        title="Check your email"
        subtitle="One quick step before your workspace opens."
        footer={
          <Link
            to={ROUTES.LOGIN}
            className="font-semibold text-accent hover:underline"
          >
            Back to Sign In
          </Link>
        }
      >
        <div className="space-y-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success-soft text-success">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <p className="text-sm leading-relaxed text-text-secondary">
            We sent a verification link to{' '}
            <span className="font-semibold text-primary">{email}</span>. Open
            the link to verify your email and automatically launch your
            dashboard.
          </p>
          <Button
            variant="outline"
            fullWidth
            onClick={() => navigate(ROUTES.LOGIN)}
          >
            Continue to Login
          </Button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      variant="signup"
      title="Create your account"
      subtitle="Set up your semester tracker and stay ahead of every exam."
      footer={
        <>
          Already have an account?{' '}
          <Link
            to={ROUTES.LOGIN}
            className="font-semibold text-accent hover:underline"
          >
            Sign in
          </Link>
        </>
      }
    >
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
          label="Full Name"
          required
          autoComplete="name"
          placeholder="Aarav Sharma"
          leftIcon={User}
          value={fullName}
          onChange={(e) => {
            setFullName(e.target.value);
            if (fieldErrors.fullName) {
              setFieldErrors((prev) => ({ ...prev, fullName: '' }));
            }
          }}
          error={fieldErrors.fullName}
        />

        <Input
          label="Email Address"
          type="email"
          required
          autoComplete="email"
          placeholder="student@university.edu"
          leftIcon={Mail}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (fieldErrors.email) {
              setFieldErrors((prev) => ({ ...prev, email: '' }));
            }
          }}
          error={fieldErrors.email}
        />

        <Input
          label="Password"
          type="password"
          required
          showPasswordToggle
          autoComplete="new-password"
          placeholder="At least 8 characters"
          helperText="Use 8 or more characters for account security."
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
          label="Confirm Password"
          type="password"
          required
          showPasswordToggle
          autoComplete="new-password"
          placeholder="Re-enter your password"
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
          Create Account
        </Button>
      </form>
    </AuthLayout>
  );
}
