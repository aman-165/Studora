import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  CheckSquare,
  Compass,
  CornerDownLeft,
  FolderOpen,
  GraduationCap,
  ListChecks,
  Search,
  X,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { NAV_GROUPS } from '@/lib/navigation';
import { fetchQuickSearchData } from '@/services/searchService';
import {
  buildQuickSearchItems,
  filterQuickSearchItems,
} from '@/utils/quickSearch';
import { cn } from '@/utils/cn';

const KIND_ICONS = {
  Page: Compass,
  Subject: BookOpen,
  Exam: GraduationCap,
  Task: CheckSquare,
  Topic: ListChecks,
  Document: FolderOpen,
};

const KIND_BADGE_CLASSES = {
  Page: 'bg-bg-subtle text-text-secondary',
  Subject: 'bg-accent-soft text-accent',
  Exam: 'bg-warning-soft text-warning',
  Task: 'bg-success-soft text-success',
  Topic: 'bg-accent-soft text-accent',
  Document: 'bg-bg-subtle text-primary',
};

export function CommandPalette() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const inputRef = useRef(null);
  const triggerRef = useRef(null);
  const optionRefs = useRef([]);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [remoteData, setRemoteData] = useState({
    subjects: [],
    exams: [],
    tasks: [],
    topics: [],
    documents: [],
  });

  const openPalette = useCallback(() => {
    setOpen(true);
    setQuery('');
    setActiveIndex(0);
  }, []);

  const closePalette = useCallback(() => {
    setOpen(false);
    setQuery('');
    window.setTimeout(() => triggerRef.current?.focus(), 0);
  }, []);

  // Global Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    const handleGlobalKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen((prev) => {
          const next = !prev;
          if (next) {
            setQuery('');
            setActiveIndex(0);
          } else {
            window.setTimeout(() => triggerRef.current?.focus(), 0);
          }
          return next;
        });
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  // Bind Escape only when palette is open
  useEffect(() => {
    if (!open) return undefined;
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closePalette();
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [open, closePalette]);

  // Load user records & focus input whenever palette opens
  useEffect(() => {
    if (!open) return;

    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 10);

    if (!user?.id) return () => clearTimeout(timer);

    let cancelled = false;
    setLoading(true);
    fetchQuickSearchData(user.id)
      .then((data) => {
        if (!cancelled) setRemoteData(data);
      })
      .catch(() => {
        // Keep local page navigation working even if network fetch fails
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, user?.id]);

  const allItems = useMemo(
    () =>
      buildQuickSearchItems({
        navGroups: NAV_GROUPS,
        subjects: remoteData.subjects,
        exams: remoteData.exams,
        tasks: remoteData.tasks,
        topics: remoteData.topics,
        documents: remoteData.documents,
      }),
    [remoteData]
  );

  const results = useMemo(
    () => filterQuickSearchItems(allItems, query, 14),
    [allItems, query]
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const handleSelect = (item) => {
    if (!item?.to) return;
    closePalette();
    navigate(item.to);
  };

  const handleInputKeyDown = (event) => {
    if (results.length === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % results.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      handleSelect(results[activeIndex] || results[0]);
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={openPalette}
        aria-label="Open quick search (Ctrl+K)"
        aria-expanded={open}
        className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-surface px-2.5 text-xs font-medium text-text-secondary shadow-sm transition-all hover:border-accent/40 hover:bg-bg-subtle hover:text-primary sm:px-3"
      >
        <Search className="h-4 w-4 shrink-0" />
        <span className="hidden sm:inline">Search anything</span>
        <kbd className="hidden rounded-md border border-border bg-bg-subtle px-1.5 py-0.5 font-sans text-[10px] font-semibold text-text-muted sm:inline-block">
          Ctrl K
        </kbd>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={(event) => {
              if (event.target === event.currentTarget) closePalette();
            }}
            className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/20 px-3 pt-[7vh] sm:px-5 sm:pt-[10vh]"
            role="dialog"
            aria-modal="true"
            aria-label="Quick search"
          >
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.16 }}
              className="w-full max-w-2xl overflow-hidden rounded-2xl border border-border/80 bg-surface shadow-[0_20px_60px_-18px_rgba(15,23,42,0.30)]"
            >
              {/* Search Input Header */}
              <div className="border-b border-border bg-surface px-4 pt-4 sm:px-5 sm:pt-5">
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-primary">Search STUDORA</p>
                    <p className="mt-0.5 text-xs text-text-muted">Find anything in your study workspace</p>
                  </div>
                  <span className="hidden rounded-md border border-border bg-bg-subtle px-2 py-1 text-[10px] font-medium text-text-muted sm:inline-flex">ESC to close</span>
                </div>
                <div className="mb-4 flex items-center gap-2.5 rounded-xl border border-border bg-bg-subtle/60 px-3 py-3 transition focus-within:border-accent/50 focus-within:bg-surface focus-within:ring-2 focus-within:ring-accent/15">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                    <Search className="h-4 w-4" />
                  </span>
                <input
                  ref={inputRef}
                  type="text"
                  role="combobox"
                  aria-expanded={open}
                  aria-controls="command-palette-listbox"
                  aria-activedescendant={
                    results[activeIndex] ? `cp-opt-${activeIndex}` : undefined
                  }
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={(event) => {
                    handleInputKeyDown(event);
                    if (
                      event.key === 'ArrowDown' ||
                      event.key === 'ArrowUp'
                    ) {
                      const nextIdx =
                        event.key === 'ArrowDown'
                          ? (activeIndex + 1) % Math.max(1, results.length)
                          : (activeIndex - 1 + Math.max(1, results.length)) %
                            Math.max(1, results.length);
                      optionRefs.current[nextIdx]?.scrollIntoView({
                        block: 'nearest',
                      });
                    }
                  }}
                  placeholder="Search pages, subjects, exams, tasks, topics, and documents..."
                  className="min-w-0 w-full bg-transparent text-sm text-primary placeholder:text-text-muted focus:outline-none"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Clear search"
                    className="rounded p-1 text-text-muted hover:bg-bg-subtle hover:text-primary"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={closePalette}
                  className="rounded border border-border px-1.5 py-0.5 text-[10px] font-semibold text-text-muted hover:bg-bg-subtle"
                >
                  Esc
                </button>
                </div>
              </div>

              {/* Results List */}
              <div
                id="command-palette-listbox"
                role="listbox"
                aria-label="Quick search results"
                className="max-h-[min(58vh,32rem)] overflow-y-auto p-2.5 sm:p-3"
              >
                {results.length === 0 ? (
                  <div className="px-4 py-10 text-center">
                    <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-bg-subtle text-text-muted">
                      <Search className="h-5 w-5" />
                    </div>
                    <p className="text-sm font-semibold text-primary">
                      {loading ? 'Looking through your workspace…' : query ? 'No results found' : 'Start with a keyword'}
                    </p>
                    <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-text-muted">
                      {loading
                        ? 'Finding your subjects, exams, tasks, topics, and documents.'
                        : query
                          ? 'Try another keyword or check your spelling.'
                          : 'Search for a page, course, exam, task, topic, or document.'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1">
                    {results.map((item, idx) => {
                      const Icon =
                        item.icon || KIND_ICONS[item.kind] || Compass;
                      const isActive = idx === activeIndex;

                      return (
                        <button
                          key={item.id}
                          id={`cp-opt-${idx}`}
                          ref={(el) => {
                            optionRefs.current[idx] = el;
                          }}
                          type="button"
                          role="option"
                          aria-selected={isActive}
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={() => handleSelect(item)}
                          className={cn(
                             'flex w-full items-center justify-between gap-3 rounded-xl border border-transparent px-3 py-2.5 text-left transition-all', 
                            isActive
                              ? 'border-accent/20 bg-accent-soft text-primary shadow-sm'
                              : 'text-text hover:border-border/70 hover:bg-bg-subtle'
                          )}
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span
                              className={cn(
                                 'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-text-secondary', 
                                isActive && 'border-accent/40 text-accent'
                              )}
                              style={
                                item.color
                                  ? {
                                      borderColor: `${item.color}40`,
                                      color: item.color,
                                    }
                                  : undefined
                              }
                            >
                              <Icon className="h-4 w-4" />
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-primary sm:text-sm">
                                {item.title}
                              </p>
                              <p className="truncate text-[11px] text-text-muted">
                                {item.subtitle}
                              </p>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <span
                              className={cn(
                                'rounded px-1.5 py-0.5 text-[10px] font-semibold',
                                KIND_BADGE_CLASSES[item.kind] ||
                                  'bg-bg-subtle text-text-secondary'
                              )}
                            >
                              {item.kind}
                            </span>
                            {isActive && (
                              <CornerDownLeft className="h-3.5 w-3.5 text-accent" />
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Footer Hints */}
              <div className="flex items-center justify-between border-t border-border bg-bg-subtle/60 px-4 py-3 text-[11px] text-text-muted sm:px-5">
                <span>
                  {loading
                    ? 'Updating search…'
                    : query
                      ? `${results.length} result${results.length === 1 ? '' : 's'}`
                      : 'Quick links'}
                </span>
                <div className="hidden items-center gap-3 sm:flex">
                  <span className="flex items-center gap-1"><kbd className="rounded border border-border bg-surface px-1">↑↓</kbd> Navigate</span>
                  <span className="flex items-center gap-1"><kbd className="rounded border border-border bg-surface px-1">↵</kbd> Open</span>
                  <span className="flex items-center gap-1"><kbd className="rounded border border-border bg-surface px-1">Esc</kbd> Close</span>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
