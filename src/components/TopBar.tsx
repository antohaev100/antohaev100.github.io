export type AppRoute = 'intro' | 'assessment' | 'results' | 'methodology' | 'history' | 'privacy';

interface TopBarProps {
  activeRoute: AppRoute;
  isAssessmentActive: boolean;
  hasResults: boolean;
  onNavigate: (route: AppRoute) => void;
  onStartNewAssessment: () => void;
}

export function TopBar({
  activeRoute,
  isAssessmentActive,
  hasResults,
  onNavigate,
  onStartNewAssessment,
}: TopBarProps) {
  const navItems: { id: AppRoute; label: string }[] = [
    { id: isAssessmentActive ? 'assessment' : 'intro', label: 'Assessment' },
    ...(hasResults ? [{ id: 'results' as AppRoute, label: 'Report' }] : []),
    { id: 'methodology', label: 'Methodology' },
    { id: 'history', label: 'History' },
  ];

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2 sm:gap-8">
        {/* Zone 1: Single-element brand wordmark */}
        <button
          type="button"
          onClick={() => onNavigate(isAssessmentActive ? 'assessment' : 'intro')}
          className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
        >
          {__APP_NAME__}
        </button>

        {/* Zone 2: Clean single-line text navigation */}
        <nav aria-label="Primary" className="flex items-center gap-3 sm:gap-7 text-xs sm:text-sm font-medium min-w-0">
          {navItems.map((item) => {
            const isCurrent =
              activeRoute === item.id ||
              (item.label === 'Assessment' &&
                (activeRoute === 'intro' || activeRoute === 'assessment'));
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-sm ${
                  isCurrent
                    ? 'text-slate-900 border-blue-700'
                    : 'text-slate-500 border-transparent hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary CTA */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={onStartNewAssessment}
            className="px-2.5 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            <span className="sm:hidden">{isAssessmentActive ? 'Restart' : 'Begin'}</span>
            <span className="hidden sm:inline">
              {isAssessmentActive ? 'Restart Test' : 'Begin Assessment'}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
