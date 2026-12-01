import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { PageLoader } from '@/components/common';
import { useAuth } from '@/hooks/useAuth';
import { ROUTES } from '@/lib/constants';

export function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg">
        <PageLoader message="Verifying your session..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to={ROUTES.LOGIN} state={{ from: location }} replace />;
  }

  return children || <Outlet />;
}
