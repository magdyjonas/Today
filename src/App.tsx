import { useMemo, useState } from 'react';
import {
  Archive,
  BarChart3,
  CheckSquare,
  Cloud,
  LayoutGrid,
  LogOut,
  Moon,
  Sun,
  UserCircle2,
  X,
} from 'lucide-react';
import {
  type AppView,
  type WidgetAccent,
  type WidgetSize,
  type WidgetTheme,
  type WidgetType,
} from './types';
import { formatJalaliLong, getTodayKeys, toPersianDigits } from './utils/jalali';
import { useTaskStore } from './hooks/useTaskStore';
import { TodayView } from './components/TodayView';
import { ArchiveView } from './components/ArchiveView';
import { ReportsView } from './components/ReportsView';
import { WidgetBuilderView } from './components/WidgetBuilderView';
import { WidgetCard, type WidgetRenderOptions } from './components/WidgetCard';

function parseWidgetFromQuery(): WidgetRenderOptions | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  if (params.get('widget') !== '1') return null;

  const type = params.get('type');
  const size = params.get('size');
  const theme = params.get('theme');
  const accent = params.get('accent');
  const maxRaw = Number(params.get('max') || 5);

  return {
    name: (params.get('name') || 'کارهای امروز').slice(0, 80),
    widgetType: (['tasks', 'progress', 'compact'].includes(type || '')
      ? type
      : 'tasks') as WidgetType,
    size: (['sm', 'md', 'lg'].includes(size || '') ? size : 'md') as WidgetSize,
    theme: (['auto', 'light', 'dark', 'glass'].includes(theme || '')
      ? theme
      : 'auto') as WidgetTheme,
    accent: (['sage', 'ocean', 'slate', 'ochre'].includes(accent || '')
      ? accent
      : 'sage') as WidgetAccent,
    maxTasks: Number.isFinite(maxRaw) ? Math.max(1, Math.min(15, maxRaw)) : 5,
    showDate: params.get('date') !== '0',
    showProgress: params.get('progress') !== '0',
    showCopyButton: params.get('copy') !== '0',
  };
}

export default function App() {
  const today = useMemo(() => getTodayKeys(), []);
  const store = useTaskStore();

  const [activeView, setActiveView] = useState<AppView>('today');
  const [selectedJalaliDate, setSelectedJalaliDate] = useState(today.jalaliDate);
  const [selectedGregorianDate, setSelectedGregorianDate] = useState(today.gregorianDate);
  const [accountSheetOpen, setAccountSheetOpen] = useState(false);

  const [pinnedWidget, setPinnedWidget] = useState<WidgetRenderOptions | null>(null);
  const [standaloneWidget, setStandaloneWidget] = useState<WidgetRenderOptions | null>(() =>
    parseWidgetFromQuery()
  );
  const [importBannerDismissed, setImportBannerDismissed] = useState(false);
  const [importing, setImporting] = useState(false);

  const isDark = store.theme === 'dark';

  const handleSelectDate = (jalaliDate: string, gregorianDate: string) => {
    setSelectedJalaliDate(jalaliDate);
    setSelectedGregorianDate(gregorianDate);
  };

  const handleQuickAddToday = async (title: string) => {
    return store.addTask({
      title,
      notes: '',
      category: 'شخصی',
      priority: 'متوسط',
      jalaliDate: today.jalaliDate,
      gregorianDate: today.gregorianDate,
    });
  };

  const handleImportLocal = async () => {
    setImporting(true);
    try {
      await store.importLocalTasksToCloud();
    } finally {
      setImporting(false);
    }
  };

  // Standalone Live Widget Mode (for iframe embedding or focused desktop/mobile widget view)
  if (standaloneWidget) {
    return (
      <div
        dir="rtl"
        className="min-h-screen bg-[#EEF3F0] dark:bg-[#0E1311] flex flex-col items-center justify-center p-4 gap-4"
      >
        <WidgetCard
          config={standaloneWidget}
          tasks={store.tasks}
          todayGregorianDate={today.gregorianDate}
          todayJalaliDate={today.jalaliDate}
          appIsDark={isDark}
          onToggleComplete={store.toggleTaskComplete}
          onQuickAdd={handleQuickAddToday}
        />
        <button
          type="button"
          onClick={() => {
            setStandaloneWidget(null);
            if (window.location.search.includes('widget=1')) {
              window.history.replaceState({}, '', window.location.pathname);
            }
          }}
          className="min-h-[44px] px-4 text-xs text-[#6A7E75] dark:text-[#869B92] hover:text-[#1C2924] dark:hover:text-[#E7EFEA] transition-colors"
        >
          بازگشت به نمای کامل امروز
        </button>
      </div>
    );
  }

  const todayPendingCount = store.tasks.filter(
    (t) => !t.archived && !t.completed && t.jalaliDate === today.jalaliDate
  ).length;

  const navItems: {
    id: AppView;
    label: string;
    shortLabel: string;
    icon: typeof CheckSquare;
    count?: number;
  }[] = [
    { id: 'today', label: 'کارهای امروز', shortLabel: 'امروز', icon: CheckSquare, count: todayPendingCount },
    { id: 'archive', label: 'آرشیو کارها', shortLabel: 'آرشیو', icon: Archive },
    { id: 'reports', label: 'گزارش عملکرد', shortLabel: 'گزارش', icon: BarChart3 },
    { id: 'widgets', label: 'ویجت‌ساز', shortLabel: 'ویجت', icon: LayoutGrid },
  ];

  const currentViewLabel = navItems.find((i) => i.id === activeView)?.label || 'کارهای امروز';

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-[#F6F8F7] dark:bg-[#111715] text-[#1C2924] dark:text-[#E7EFEA] flex transition-colors"
    >
      {/* Desktop Right Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-[256px] shrink-0 bg-white dark:bg-[#18201D] border-l border-[#E4EBE7] dark:border-[#26332E] sticky top-0 h-screen">
        <div className="h-16 px-5 flex items-center border-b border-[#EDF2EF] dark:border-[#232F2A]">
          <button
            type="button"
            onClick={() => {
              setActiveView('today');
              handleSelectDate(today.jalaliDate, today.gregorianDate);
            }}
            className="text-lg font-bold tracking-tight text-[#1C2924] dark:text-[#E7EFEA] whitespace-nowrap"
          >
            امروز
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`w-full min-h-[44px] px-3.5 rounded-xl text-sm flex items-center justify-between gap-3 transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#E6F2EE] dark:bg-[#1E2F2A] text-[#2D6A5B] dark:text-[#6EC2A9] font-semibold'
                    : 'text-[#52665E] dark:text-[#96AAA1] hover:bg-[#EDF2EF] dark:hover:bg-[#1E2824] hover:text-[#1C2924] dark:hover:text-[#E7EFEA]'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {typeof item.count === 'number' && item.count > 0 && (
                  <span className="text-xs tabular-nums opacity-80">
                    {toPersianDigits(item.count)}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#EDF2EF] dark:border-[#232F2A] space-y-3">
          {!store.isFirebaseConfigured ? (
            <p className="text-[11px] text-[#6A7E75] dark:text-[#869B92] leading-relaxed">
              ذخیره‌سازی آفلاین روی دستگاه شما فعال است.
            </p>
          ) : store.user ? (
            <div className="space-y-2.5">
              <div className="text-xs">
                <div className="font-medium text-[#1C2924] dark:text-[#E7EFEA] truncate">
                  {store.user.displayName || 'کاربر امروز'}
                </div>
                <div className="text-[#6A7E75] dark:text-[#869B92] truncate mt-0.5">
                  همگام‌سازی ابری فعال است
                </div>
              </div>
              <button
                type="button"
                onClick={() => void store.signOutUser()}
                disabled={store.authBusy}
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#E4EBE7] dark:border-[#26332E] text-xs font-medium text-[#52665E] dark:text-[#96AAA1] hover:bg-[#EDF2EF] dark:hover:bg-[#1E2824] inline-flex items-center justify-center gap-2 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>خروج از حساب</span>
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-[11px] text-[#6A7E75] dark:text-[#869B92] leading-relaxed">
                کارهای شما روی دستگاه ذخیره می‌شوند. برای همگام‌سازی ابری وارد شوید.
              </p>
              <button
                type="button"
                onClick={() => void store.signInWithGoogle()}
                disabled={store.authBusy}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#2D6A5B] hover:bg-[#235548] dark:bg-[#3B8773] dark:hover:bg-[#317361] text-white text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
              >
                <Cloud className="w-3.5 h-3.5" />
                <span>ورود با حساب گوگل</span>
              </button>
              {store.authError && (
                <p className="text-[11px] text-[#B84A4A] dark:text-[#E18787]">{store.authError}</p>
              )}
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Mobile-First Single-Row Top Bar (56px mobile / 64px desktop) */}
        <header className="h-14 lg:h-16 pt-safe px-3.5 sm:px-6 lg:px-8 bg-white/92 dark:bg-[#18201D]/92 backdrop-blur-md border-b border-[#E4EBE7] dark:border-[#26332E] sticky top-0 z-30 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => {
                setActiveView('today');
                handleSelectDate(today.jalaliDate, today.gregorianDate);
              }}
              className="lg:hidden text-base font-bold tracking-tight text-[#1C2924] dark:text-[#E7EFEA] whitespace-nowrap shrink-0"
            >
              امروز
            </button>
            <span aria-hidden="true" className="lg:hidden text-[#C5D3CC] dark:text-[#35463F]">
              ·
            </span>
            <span className="text-sm lg:text-base font-medium lg:font-semibold text-[#52665E] dark:text-[#96AAA1] lg:text-[#1C2924] lg:dark:text-[#E7EFEA] truncate">
              {currentViewLabel}
            </span>
            <span aria-hidden="true" className="text-[#C5D3CC] dark:text-[#35463F] hidden lg:inline">
              /
            </span>
            <span className="text-xs text-[#6A7E75] dark:text-[#869B92] truncate hidden lg:inline tabular-nums">
              {formatJalaliLong(today.gregorianDate)}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={store.toggleTheme}
              aria-label={isDark ? 'تغییر به تم روشن' : 'تغییر به تم تیره'}
              className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:h-10 sm:px-3.5 rounded-xl sm:border sm:border-[#E4EBE7] sm:dark:border-[#26332E] text-xs font-medium text-[#52665E] dark:text-[#96AAA1] hover:bg-[#EDF2EF] dark:hover:bg-[#1E2824] inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              {isDark ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
              <span className="hidden sm:inline">{isDark ? 'تم روشن' : 'تم تیره'}</span>
            </button>

            {/* Mobile Account / Sync Trigger */}
            {store.isFirebaseConfigured && (
              <button
                type="button"
                onClick={() => setAccountSheetOpen(true)}
                aria-label="حساب کاربری و همگام‌سازی"
                className={`lg:hidden min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center transition-colors shrink-0 ${
                  store.user
                    ? 'text-[#2D6A5B] dark:text-[#6EC2A9] bg-[#E6F2EE]/70 dark:bg-[#1E2F2A]/70'
                    : 'text-[#52665E] dark:text-[#96AAA1] hover:bg-[#EDF2EF] dark:hover:bg-[#1E2824]'
                }`}
              >
                {store.user ? (
                  <UserCircle2 className="w-5 h-5" />
                ) : (
                  <Cloud className="w-5 h-5" />
                )}
              </button>
            )}
          </div>
        </header>

        {/* Main Viewport — extra bottom clearance on mobile for fixed thumb tab bar */}
        <main className="flex-1 w-full max-w-[1200px] mx-auto px-3.5 sm:px-6 lg:px-8 py-4 sm:py-6 pb-24 lg:pb-8">
          {/* Optional Local-to-Cloud Migration Prompt */}
          {store.user && store.localTasksCountForImport > 0 && !importBannerDismissed && (
            <div className="mb-4 px-4 py-3.5 rounded-2xl bg-[#E6F2EE] dark:bg-[#1B2B26] border border-[#C9E2DA] dark:border-[#2A423A] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-[#1C2924] dark:text-[#E7EFEA] leading-relaxed">
                {toPersianDigits(store.localTasksCountForImport)} کار ذخیره شده روی این دستگاه وجود دارد. مایل به انتقال آن‌ها به حساب ابری هستید؟
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleImportLocal()}
                  disabled={importing}
                  className="flex-1 sm:flex-initial min-h-[40px] px-3.5 rounded-xl bg-[#2D6A5B] dark:bg-[#3B8773] text-white text-xs font-medium whitespace-nowrap disabled:opacity-50"
                >
                  {importing ? 'در حال انتقال...' : 'انتقال به فضای ابری'}
                </button>
                <button
                  type="button"
                  onClick={() => setImportBannerDismissed(true)}
                  className="min-h-[40px] px-3 rounded-xl text-xs text-[#52665E] dark:text-[#96AAA1] hover:bg-black/5 dark:hover:bg-white/5 whitespace-nowrap"
                >
                  بستن
                </button>
              </div>
            </div>
          )}

          {activeView === 'today' && (
            <TodayView
              tasks={store.tasks}
              loading={store.loadingData}
              selectedJalaliDate={selectedJalaliDate}
              selectedGregorianDate={selectedGregorianDate}
              todayJalaliDate={today.jalaliDate}
              todayGregorianDate={today.gregorianDate}
              onSelectDate={handleSelectDate}
              onAddTask={store.addTask}
              onToggleComplete={store.toggleTaskComplete}
              onToggleArchive={store.toggleTaskArchive}
              onUpdateTask={store.updateTaskDetails}
              onRestoreToDate={store.restoreTaskToDate}
              onDeleteTask={store.deleteTask}
            />
          )}

          {activeView === 'archive' && (
            <ArchiveView
              tasks={store.tasks}
              todayJalaliDate={today.jalaliDate}
              todayGregorianDate={today.gregorianDate}
              onToggleArchive={store.toggleTaskArchive}
              onRestoreToDate={store.restoreTaskToDate}
              onDeleteTask={store.deleteTask}
            />
          )}

          {activeView === 'reports' && (
            <ReportsView
              tasks={store.tasks}
              todayJalaliDate={today.jalaliDate}
              todayGregorianDate={today.gregorianDate}
              isDark={isDark}
            />
          )}

          {activeView === 'widgets' && (
            <WidgetBuilderView
              tasks={store.tasks}
              savedWidgets={store.widgets}
              todayGregorianDate={today.gregorianDate}
              todayJalaliDate={today.jalaliDate}
              appIsDark={isDark}
              pinnedWidget={pinnedWidget}
              onPinWidget={setPinnedWidget}
              onLaunchStandalone={setStandaloneWidget}
              onSavePreset={store.saveWidgetPreset}
              onDeletePreset={store.deleteWidgetPreset}
              onToggleComplete={store.toggleTaskComplete}
              onQuickAddToday={handleQuickAddToday}
            />
          )}
        </main>
      </div>

      {/* Fixed Mobile Bottom Tab Bar (Thumb-Zone Ergonomics) */}
      <nav
        aria-label="ناوبری اصلی"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-[#18201D]/95 backdrop-blur-md border-t border-[#E4EBE7] dark:border-[#26332E] pb-safe"
      >
        <div className="grid grid-cols-4 h-16 max-w-lg mx-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`relative flex flex-col items-center justify-center gap-1 min-h-[48px] transition-colors ${
                  active
                    ? 'text-[#2D6A5B] dark:text-[#6EC2A9] font-semibold'
                    : 'text-[#6A7E75] dark:text-[#869B92]'
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 w-8 h-0.5 rounded-b-full bg-[#2D6A5B] dark:bg-[#56A891]"
                  />
                )}
                <span className="relative">
                  <Icon className="w-[21px] h-[21px]" strokeWidth={active ? 2.25 : 1.8} />
                  {typeof item.count === 'number' && item.count > 0 && (
                    <span className="absolute -top-1.5 -left-3.5 text-[10px] font-semibold tabular-nums text-[#2D6A5B] dark:text-[#6EC2A9]">
                      {toPersianDigits(item.count)}
                    </span>
                  )}
                </span>
                <span className="text-[11px] leading-none whitespace-nowrap">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Mobile Account & Cloud Sync Bottom Sheet */}
      {accountSheetOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end">
          <button
            type="button"
            aria-label="بستن پنجره حساب کاربری"
            onClick={() => setAccountSheetOpen(false)}
            className="flex-1 bg-black/45 backdrop-blur-[2px]"
          />
          <div className="bg-white dark:bg-[#18201D] rounded-t-3xl border-t border-[#E4EBE7] dark:border-[#26332E] px-5 pt-3 pb-6 pb-safe space-y-4 shadow-2xl">
            <div className="w-10 h-1.5 rounded-full bg-[#D7E0DC] dark:bg-[#2F3E38] mx-auto" />
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#1C2924] dark:text-[#E7EFEA]">
                حساب کاربری و همگام‌سازی
              </h2>
              <button
                type="button"
                onClick={() => setAccountSheetOpen(false)}
                aria-label="بستن"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#6A7E75] hover:bg-[#EDF2EF] dark:hover:bg-[#232F2A]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {store.user ? (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-[#F6F8F7] dark:bg-[#131A17] space-y-1">
                  <div className="text-sm font-semibold text-[#1C2924] dark:text-[#E7EFEA]">
                    {store.user.displayName || 'کاربر امروز'}
                  </div>
                  <div className="text-xs text-[#6A7E75] dark:text-[#869B92]">
                    {store.user.email}
                  </div>
                  <div className="text-xs text-[#2D6A5B] dark:text-[#6EC2A9] pt-1">
                    همگام‌سازی ابری با فضای شخصی شما فعال است
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await store.signOutUser();
                    setAccountSheetOpen(false);
                  }}
                  disabled={store.authBusy}
                  className="w-full min-h-[48px] px-4 rounded-2xl border border-[#E4EBE7] dark:border-[#26332E] text-sm font-medium text-[#52665E] dark:text-[#96AAA1] inline-flex items-center justify-center gap-2"
                >
                  <LogOut className="w-4 h-4" />
                  <span>خروج از حساب</span>
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-xs text-[#6A7E75] dark:text-[#869B92] leading-relaxed">
                  در حال حاضر تمام کارها و گزارش‌های شما روی همین گوشی ذخیره می‌شوند. با ورود از طریق حساب گوگل، اطلاعات شما به‌صورت امن در فضای ابری همگام‌سازی می‌شوند.
                </p>
                {store.authError && (
                  <p className="text-xs text-[#B84A4A] dark:text-[#E18787]">{store.authError}</p>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    await store.signInWithGoogle();
                    setAccountSheetOpen(false);
                  }}
                  disabled={store.authBusy}
                  className="w-full min-h-[48px] px-4 rounded-2xl bg-[#2D6A5B] hover:bg-[#235548] dark:bg-[#3B8773] text-white text-sm font-medium inline-flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <Cloud className="w-4 h-4" />
                  <span>ورود با حساب گوگل</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Pinned Floating Widget Overlay — cleared cleanly above bottom tab bar on mobile */}
      {pinnedWidget && (
        <div className="fixed bottom-20 lg:bottom-4 left-3 right-3 sm:right-auto sm:left-4 z-35 flex justify-center sm:justify-start pointer-events-none">
          <div className="relative pointer-events-auto w-full max-w-[360px]">
            <button
              type="button"
              onClick={() => setPinnedWidget(null)}
              aria-label="بستن ویجت شناور"
              className="absolute -top-3 -left-2 z-10 w-8 h-8 rounded-full bg-white dark:bg-[#232F2A] border border-[#E4EBE7] dark:border-[#34453E] text-[#52665E] dark:text-[#96AAA1] flex items-center justify-center shadow-sm"
            >
              <X className="w-4 h-4" />
            </button>
            <WidgetCard
              config={pinnedWidget}
              tasks={store.tasks}
              todayGregorianDate={today.gregorianDate}
              todayJalaliDate={today.jalaliDate}
              appIsDark={isDark}
              onToggleComplete={store.toggleTaskComplete}
              onQuickAdd={handleQuickAddToday}
            />
          </div>
        </div>
      )}
    </div>
  );
}
