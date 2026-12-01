import { useEffect, useRef, useState } from 'react';
import { cn } from '@/utils/cn';

/**
 * Measures the rendered width of the chart wrapper via ResizeObserver so
 * Recharts components can adapt margins, tick intervals, and radii to the
 * actual parent container width rather than relying on fixed desktop sizes.
 */
export function ResponsiveChartBox({
  children,
  className,
  minHeight = 208,
}) {
  const containerRef = useRef(null);
  const [width, setWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 375
  );

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;

    const updateWidth = (nextWidth) => {
      if (Number.isFinite(nextWidth) && nextWidth > 0) {
        setWidth(Math.round(nextWidth));
      }
    };

    updateWidth(node.getBoundingClientRect().width);

    if (typeof ResizeObserver === 'undefined') {
      const onResize = () => updateWidth(node.getBoundingClientRect().width);
      window.addEventListener('resize', onResize);
      return () => window.removeEventListener('resize', onResize);
    }

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        updateWidth(entry.contentRect.width);
      }
    });
    observer.observe(node);

    return () => observer.disconnect();
  }, []);

  const isNarrow = width < 380;
  const isCompact = width < 520;

  return (
    <div
      ref={containerRef}
      style={{ minHeight }}
      className={cn('relative w-full min-w-0', className)}
    >
      {typeof children === 'function'
        ? children({ width, isNarrow, isCompact })
        : children}
    </div>
  );
}
