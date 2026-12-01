import { NavLink } from 'react-router-dom';
import { MOBILE_BOTTOM_NAV } from '@/lib/navigation';
import { cn } from '@/utils/cn';

export function MobileBottomNav() {
  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border/80 bg-surface/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_24px_rgba(15,23,42,0.04)] backdrop-blur-xl md:hidden"
    >
      <div className="grid grid-cols-5">
        {MOBILE_BOTTOM_NAV.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  'relative flex "min-h-[3.75rem]" flex-col items-center justify-center gap-1 px-1 py-1.5 text-[10px] font-semibold transition-colors duration-150 sm:text-[11px]',
                  isActive
                    ? 'text-accent after:absolute after:top-0 after:left-1/2 after:h-0.5 after:w-8 after:-translate-x-1/2 after:rounded-full after:bg-accent'
                    : 'text-text-muted hover:text-primary'
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={cn(
                      '"h-[18px]" "w-[18px]" transition-transform duration-150',
                      isActive && 'scale-105',
                      isActive ? 'text-accent' : 'text-text-muted'
                    )}
                  />
                  <span className="truncate">{item.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
