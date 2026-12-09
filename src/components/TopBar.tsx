import type { AssessmentBattery } from '../engine/types';

export type AppRoute =
  | 'home'
  | 'matrix_intro'
  | 'matrix_assessment'
  | 'matrix_results'
  | 'spatial_intro'
  | 'spatial_assessment'
  | 'spatial_results'
  | 'wm_intro'
  | 'wm_assessment'
  | 'wm_results'
  | 'speed_intro'
  | 'speed_assessment'
  | 'speed_results'
  | 'quant_intro'
  | 'quant_assessment'
  | 'quant_results'
  | 'quiz'
  | 'methodology'
  | 'history'
  | 'privacy';

interface TopBarProps {
  activeRoute: AppRoute;
  activeBattery: AssessmentBattery;
  isAssessmentActive: boolean;
  onNavigate: (route: AppRoute) => void;
  onPrimaryAction: () => void;
}

export function TopBar({
  activeRoute,
  activeBattery,
  isAssessmentActive,
  onNavigate,
  onPrimaryAction,
}: TopBarProps) {
  const navItems: { id: AppRoute; label: string; isActive: boolean; desktopOnly?: boolean }[] = [
    {
      id: isAssessmentActive && activeBattery === 'matrix' ? 'matrix_assessment' : 'matrix_intro',
      label: 'Matrices',
      isActive:
        activeRoute === 'matrix_intro' ||
        activeRoute === 'matrix_assessment' ||
        activeRoute === 'matrix_results',
    },
    {
      id: isAssessmentActive && activeBattery === 'spatial' ? 'spatial_assessment' : 'spatial_intro',
      label: 'Spatial',
      isActive:
        activeRoute === 'spatial_intro' ||
        activeRoute === 'spatial_assessment' ||
        activeRoute === 'spatial_results',
    },
    {
      id: isAssessmentActive && activeBattery === 'wm' ? 'wm_assessment' : 'wm_intro',
      label: 'Memory',
      isActive:
        activeRoute === 'wm_intro' ||
        activeRoute === 'wm_assessment' ||
        activeRoute === 'wm_results',
    },
    {
      id: isAssessmentActive && activeBattery === 'speed' ? 'speed_assessment' : 'speed_intro',
      label: 'Speed',
      isActive:
        activeRoute === 'speed_intro' ||
        activeRoute === 'speed_assessment' ||
        activeRoute === 'speed_results',
    },
    {
      id: isAssessmentActive && activeBattery === 'quant' ? 'quant_assessment' : 'quant_intro',
      label: 'Quant',
      isActive:
        activeRoute === 'quant_intro' ||
        activeRoute === 'quant_assessment' ||
        activeRoute === 'quant_results',
    },
    {
      id: 'quiz',
      label: 'IQ Quiz',
      isActive: activeRoute === 'quiz',
      desktopOnly: true,
    },
    {
      id: 'methodology',
      label: 'Methodology',
      isActive: activeRoute === 'methodology',
      desktopOnly: true,
    },
    {
      id: 'history',
      label: 'History',
      isActive: activeRoute === 'history',
      desktopOnly: true,
    },
  ];

  const ctaDesktop = isAssessmentActive
    ? 'Restart Test'
    : activeRoute === 'spatial_intro' || activeRoute === 'spatial_results'
      ? 'Begin Spatial'
      : activeRoute === 'wm_intro' || activeRoute === 'wm_results'
        ? 'Begin Memory'
        : activeRoute === 'speed_intro' || activeRoute === 'speed_results'
          ? 'Begin Speed'
          : activeRoute === 'quant_intro' || activeRoute === 'quant_results'
            ? 'Begin Quant'
            : 'Begin Assessment';
  const ctaMobile = isAssessmentActive ? 'Restart' : 'Begin';

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2 sm:gap-8">
        {/* Zone 1: Single-element brand wordmark (navigates Home) */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="text-sm sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
        >
          {__APP_NAME__}
        </button>

        {/* Zone 2: Clean single-line text navigation */}
        <nav
          aria-label="Primary"
          className="flex items-center gap-2.5 sm:gap-6 text-[11px] sm:text-sm font-medium min-w-0"
        >
          {navItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`${
                item.desktopOnly ? 'hidden sm:inline-flex' : 'inline-flex'
              } whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-sm ${
                item.isActive
                  ? 'text-slate-900 border-blue-700'
                  : 'text-slate-500 border-transparent hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Single primary CTA */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={onPrimaryAction}
            className="px-2.5 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            <span className="sm:hidden">{ctaMobile}</span>
            <span className="hidden sm:inline">{ctaDesktop}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
