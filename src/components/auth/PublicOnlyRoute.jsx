import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { PageLoader } from '@/components/common';
import { useAuth } from '@/hooks/useAuth';
import { ROUTES } from '@/lib/constants';

export function PublicOnlyRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg">
        <PageLoader message="Loading..." />
      </div>
    );
  }

  if (isAuthenticated) {
    const redirectTo = location.state?.from?.pathname || ROUTES.DASHBOARD;
    return <Navigate to={redirectTo} replace />;
  }

  return children || <Outlet />;
}
