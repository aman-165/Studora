import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { MobileBottomNav } from '@/components/layout/MobileBottomNav';
import { Navbar } from '@/components/layout/Navbar';
import { Sidebar } from '@/components/layout/Sidebar';
import { APP_CONFIG } from '@/lib/constants';
import { getRouteMeta } from '@/lib/navigation';
import { cn } from '@/utils/cn';

export function DashboardLayout({
  children,
  title,
  subtitle,
  rightActions,
  rightAside,
  contentClassName,
}) {
  const { pathname } = useLocation();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const routeMeta = getRouteMeta(pathname);
  const resolvedTitle = title || routeMeta.title;
  const resolvedSubtitle = subtitle || routeMeta.description;

  useEffect(() => {
    document.title = `${resolvedTitle} — ${APP_CONFIG.name}`;
  }, [resolvedTitle]);

  return (
    <div className="flex min-h-screen w-full overflow-x-clip bg-bg text-text">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-3.5 focus:py-2 focus:text-xs focus:font-semibold focus:text-text-inverse focus:shadow-md"
      >
        Skip to main content
      </a>
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Navbar
          title={resolvedTitle}
          subtitle={resolvedSubtitle}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          rightActions={rightActions}
        />

        <main
          id="main-content"
          tabIndex={-1}
          className="min-w-0 flex-1 px-3 py-4 pb-[calc(5.25rem+env(safe-area-inset-bottom))] focus:outline-none sm:px-5 sm:py-6 sm:pb-8 lg:px-6 xl:px-7"
        >
          <div className="mx-auto flex w-full max-w-[1480px] min-w-0 flex-col gap-4 sm:gap-5 xl:flex-row xl:items-start 2xl:gap-7">
            <div className={cn('min-w-0 flex-1', contentClassName)}>
              {children}
            </div>

            {rightAside && (
              <aside className="w-full min-w-0 shrink-0 space-y-5 xl:w-80">
                {rightAside}
              </aside>
            )}
          </div>
        </main>
      </div>

      <MobileBottomNav />
    </div>
  );
}
