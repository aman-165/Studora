import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, Mail } from 'lucide-react';
import { Button, Input } from '@/components/common';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { AuthLayout } from '@/layouts/AuthLayout';
import { ROUTES } from '@/lib/constants';
import { authService } from '@/services/authService';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPasswordPage() {
  const toast = useToast();
  const { isConfigured } = useAuth();

  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');

    if (!email.trim()) {
      setEmailError('Email address is required.');
      return;
    }
    if (!EMAIL_REGEX.test(email.trim())) {
      setEmailError('Enter a valid email address.');
      return;
    }

    setEmailError('');
    setIsSubmitting(true);

    try {
      await authService.requestPasswordReset(email);
      setSent(true);
      toast.success(
        'Reset link sent',
        'Check your email for password reset instructions.'
      );
    } catch (error) {
      setFormError(
        error?.message || 'Unable to send reset email. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      variant="forgot"
      title="Reset your password"
      subtitle="Enter your account email and we will send you a password reset link."
      footer={
        <Link
          to={ROUTES.LOGIN}
          className="inline-flex items-center gap-1.5 font-medium text-accent hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Sign In
        </Link>
      }
    >
      {sent ? (
        <div className="space-y-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success-soft text-success">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <p className="text-sm leading-relaxed text-text-secondary">
            If an account exists for{' '}
            <span className="font-semibold text-primary">{email}</span>, a
            password reset link is on its way.
          </p>
          <Button variant="outline" fullWidth onClick={() => setSent(false)}>
            Send another link
          </Button>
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
            label="Email Address"
            type="email"
            required
            autoComplete="email"
            placeholder="student@university.edu"
            leftIcon={Mail}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (emailError) setEmailError('');
            }}
            error={emailError}
          />

          <Button
            type="submit"
            variant="accent"
            size="lg"
            fullWidth
            isLoading={isSubmitting}
            disabled={!isConfigured}
          >
            Send Reset Link
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
