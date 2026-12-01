import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Button, Card } from '@/components/common';
import { useAuth } from '@/hooks/useAuth';
import { APP_CONFIG, ROUTES } from '@/lib/constants';

export default function NotFoundPage() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-bg px-4 py-12 text-center">
      <Card className="w-full max-w-md p-8">
        <img
          src="/branding/studora-symbol.svg"
          alt="STUDORA logo"
          className="mx-auto h-12 w-12 object-contain"
        />
        <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-accent">
          404 — Page Not Found
        </p>
        <h1 className="mt-2 font-display text-2xl font-bold text-primary">
          This study route doesn&apos;t exist
        </h1>
        <p className="mt-2 text-sm text-text-secondary">
          Return to {APP_CONFIG.name} to keep your semester plan on track.
        </p>
        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <Link to={isAuthenticated ? ROUTES.DASHBOARD : ROUTES.LANDING}>
            <Button variant="accent" leftIcon={ArrowLeft} fullWidth>
              {isAuthenticated ? 'Back to Dashboard' : 'Back to Home'}
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
