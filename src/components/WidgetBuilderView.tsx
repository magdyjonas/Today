import { useMemo, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  Maximize2,
  Pin,
  Save,
  Trash2,
} from 'lucide-react';
import {
  type DailyTask,
  VALIDATION_LIMITS,
  type WidgetAccent,
  type WidgetConfig,
  type WidgetSize,
  type WidgetTheme,
  type WidgetType,
} from '../types';
import { formatJalaliLong, toPersianDigits } from '../utils/jalali';
import { copyToClipboard } from '../utils/clipboard';
import { WidgetCard, type WidgetRenderOptions } from './WidgetCard';

interface WidgetBuilderViewProps {
  tasks: DailyTask[];
  savedWidgets: WidgetConfig[];
  todayGregorianDate: string;
  todayJalaliDate: string;
  appIsDark: boolean;
  pinnedWidget: WidgetRenderOptions | null;
  onPinWidget: (config: WidgetRenderOptions | null) => void;
  onLaunchStandalone: (config: WidgetRenderOptions) => void;
  onSavePreset: (
    input: Omit<WidgetConfig, 'id' | 'ownerId' | 'createdAtMs' | 'updatedAtMs'>
  ) => Promise<boolean>;
  onDeletePreset: (id: string) => Promise<void>;
  onToggleComplete: (task: DailyTask) => Promise<void>;
  onQuickAddToday: (title: string) => Promise<boolean>;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildStandaloneHtmlFile(
  config: WidgetRenderOptions,
  todayTasks: DailyTask[],
  todayGregorianDate: string
): string {
  const isDark = config.theme === 'dark';
  const accentHexMap: Record<WidgetAccent, string> = {
    sage: isDark ? '#56A891' : '#2D6A5B',
    ocean: isDark ? '#5DA0BD' : '#2C637C',
    slate: isDark ? '#8AA0AE' : '#4A5964',
    ochre: isDark ? '#D1A054' : '#9E6E2E',
  };
  const accent = accentHexMap[config.accent];
  const widthPx = config.size === 'sm' ? 290 : config.size === 'lg' ? 470 : 370;
  const visible = todayTasks.slice(0, config.maxTasks);
  const doneCount = todayTasks.filter((t) => t.completed).length;
  const pct = todayTasks.length > 0 ? Math.round((doneCount / todayTasks.length) * 100) : 0;

  const itemsHtml =
    visible.length === 0
      ? `<li class="empty">کاری برای امروز ثبت نشده است</li>`
      : visible
          .map(
            (t) => `
          <li class="item ${t.completed ? 'done' : ''}">
            <label class="row">
              <input type="checkbox" ${t.completed ? 'checked' : ''} onchange="this.closest('li').classList.toggle('done')" />
              <span>${escapeHtml(t.title)}</span>
            </label>
            ${
              config.showCopyButton
                ? `<button type="button" class="copy-btn" onclick="copyText(this, ${JSON.stringify(
                    t.title
                  )})">کپی</button>`
                : ''
            }
          </li>`
          )
          .join('');

  return `<!doctype html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>${escapeHtml(config.name || 'ویجت امروز')}</title>
  <link href="https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;600&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; font-family: 'Vazirmatn', system-ui, sans-serif; }
    body { margin: 0; padding: 16px; background: ${isDark ? '#111715' : '#F6F8F7'}; color: ${isDark ? '#E7EFEA' : '#1C2924'}; }
    .widget { width: 100%; max-width: ${widthPx}px; margin: 0 auto; background: ${isDark ? '#161E1B' : '#FFFFFF'}; border: 1px solid ${isDark ? '#26332E' : '#E2EAE6'}; border-radius: 16px; padding: 16px; }
    .head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
    .title { font-size: 14px; font-weight: 600; margin: 0; }
    .date { font-size: 11px; color: ${isDark ? '#8EA39A' : '#62756D'}; margin-top: 4px; }
    .pct { font-size: 12px; font-weight: 600; color: ${accent}; }
    .bar { height: 6px; border-radius: 999px; background: ${isDark ? '#24312C' : '#EDF2EF'}; margin-top: 12px; overflow: hidden; }
    .bar-fill { height: 100%; width: ${pct}%; background: ${accent}; border-radius: 999px; }
    ul { list-style: none; padding: 8px 0 0; margin: 12px 0 0; border-top: 1px solid ${isDark ? '#24312C' : '#EDF2EF'}; }
    .item { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 0; border-bottom: 1px solid ${isDark ? '#24312C' : '#EDF2EF'}; font-size: 12px; }
    .item:last-child { border-bottom: none; }
    .item.done span { text-decoration: line-through; opacity: 0.6; }
    .row { display: flex; align-items: center; gap: 8px; cursor: pointer; flex: 1; }
    .copy-btn { border: none; background: transparent; color: ${accent}; font-size: 11px; cursor: pointer; padding: 4px 8px; border-radius: 6px; }
    .copy-btn:hover { background: ${isDark ? '#24312C' : '#EDF2EF'}; }
    .empty { text-align: center; font-size: 12px; color: ${isDark ? '#8EA39A' : '#62756D'}; padding: 16px 0; }
  </style>
</head>
<body>
  <div class="widget">
    <div class="head">
      <div>
        <h1 class="title">${escapeHtml(config.name || 'کارهای امروز')}</h1>
        ${config.showDate ? `<div class="date">${escapeHtml(formatJalaliLong(todayGregorianDate))}</div>` : ''}
      </div>
      ${config.showProgress ? `<div class="pct">${toPersianDigits(pct)}٪</div>` : ''}
    </div>
    ${config.showProgress ? `<div class="bar"><div class="bar-fill"></div></div>` : ''}
    <ul>${itemsHtml}</ul>
  </div>
  <script>
    function copyText(btn, txt) {
      if (navigator.clipboard) {
        navigator.clipboard.writeText(txt).then(function() {
          btn.textContent = 'کپی شد';
          setTimeout(function() { btn.textContent = 'کپی'; }, 1500);
        });
      }
    }
  </script>
</body>
</html>`;
}

export function WidgetBuilderView({
  tasks,
  savedWidgets,
  todayGregorianDate,
  todayJalaliDate,
  appIsDark,
  pinnedWidget,
  onPinWidget,
  onLaunchStandalone,
  onSavePreset,
  onDeletePreset,
  onToggleComplete,
  onQuickAddToday,
}: WidgetBuilderViewProps) {
  const [config, setConfig] = useState<WidgetRenderOptions>({
    name: 'کارهای امروز من',
    widgetType: 'tasks',
    size: 'md',
    theme: 'auto',
    accent: 'sage',
    maxTasks: 5,
    showDate: true,
    showProgress: true,
    showCopyButton: true,
  });

  const [saving, setSaving] = useState(false);
  const [saveDone, setSaveDone] = useState(false);
  const [copiedEmbed, setCopiedEmbed] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const widgetUrl = useMemo(() => {
    const base = typeof window !== 'undefined' ? window.location.origin + window.location.pathname : '';
    const params = new URLSearchParams({
      widget: '1',
      name: config.name.slice(0, 80),
      type: config.widgetType,
      size: config.size,
      theme: config.theme,
      accent: config.accent,
      max: String(config.maxTasks),
      date: config.showDate ? '1' : '0',
      progress: config.showProgress ? '1' : '0',
      copy: config.showCopyButton ? '1' : '0',
    });
    return `${base}?${params.toString()}`;
  }, [config]);

  const embedCode = useMemo(() => {
    const w = config.size === 'sm' ? 310 : config.size === 'lg' ? 490 : 390;
    const h = config.widgetType === 'compact' ? 120 : config.widgetType === 'progress' ? 270 : 380;
    return `<iframe src="${widgetUrl}" width="${w}" height="${h}" style="border:0;border-radius:16px;overflow:hidden;" title="${escapeHtml(
      config.name || 'امروز'
    )}"></iframe>`;
  }, [widgetUrl, config.size, config.widgetType, config.name]);

  const handleSave = async () => {
    if (!config.name.trim() || saving) return;
    setSaving(true);
    try {
      const ok = await onSavePreset(config);
      if (ok) {
        setSaveDone(true);
        window.setTimeout(() => setSaveDone(false), 1800);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleCopyEmbed = async () => {
    const ok = await copyToClipboard(embedCode);
    if (ok) {
      setCopiedEmbed(true);
      window.setTimeout(() => setCopiedEmbed(false), 1800);
    }
  };

  const handleCopyUrl = async () => {
    const ok = await copyToClipboard(widgetUrl);
    if (ok) {
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 1800);
    }
  };

  const handleDownloadHtml = () => {
    const todayTasks = tasks.filter((t) => !t.archived && t.jalaliDate === todayJalaliDate);
    const html = buildStandaloneHtmlFile(config, todayTasks, todayGregorianDate);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aramkar-widget-${todayJalaliDate}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const loadPreset = (preset: WidgetConfig) => {
    setConfig({
      name: preset.name,
      widgetType: preset.widgetType,
      size: preset.size,
      theme: preset.theme,
      accent: preset.accent,
      maxTasks: preset.maxTasks,
      showDate: preset.showDate,
      showProgress: preset.showProgress,
      showCopyButton: preset.showCopyButton,
    });
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 xl:grid-cols-[380px_minmax(0,1fr)] gap-5 lg:gap-6 items-start">
        {/* Controls Panel (below preview on mobile, side column on desktop) */}
        <section className="order-2 xl:order-1 bg-white dark:bg-[#18201D] border border-[#E4EBE7] dark:border-[#26332E] rounded-2xl p-4 sm:p-5 space-y-5">
          <div>
            <h1 className="text-xl font-semibold text-[#1C2924] dark:text-[#E7EFEA]">
              ویجت‌ساز امروز
            </h1>
            <p className="mt-1 text-xs text-[#6A7E75] dark:text-[#869B92] leading-relaxed">
              ویجت اختصاصی خود را بسازید، روی صفحه پین کنید، فایل مستقل دانلود کنید یا در صفحه شروع و Notion جاسازی نمایید.
            </p>
          </div>

          <div className="space-y-4 pt-2 border-t border-[#EDF2EF] dark:border-[#232F2A]">
            {/* Widget Title */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#52665E] dark:text-[#96AAA1]">
                عنوان ویجت
              </label>
              <input
                type="text"
                value={config.name}
                maxLength={VALIDATION_LIMITS.WIDGET_NAME_MAX}
                onChange={(e) => setConfig((c) => ({ ...c, name: e.target.value }))}
                className="w-full h-10 px-3.5 rounded-xl bg-[#F6F8F7] dark:bg-[#131A17] border border-[#E4EBE7] dark:border-[#26332E] text-sm text-[#1C2924] dark:text-[#E7EFEA] focus:outline-none focus:border-[#2D6A5B]"
              />
            </div>

            {/* Widget Type */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#52665E] dark:text-[#96AAA1]">
                نوع نمایش
              </label>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F6F8F7] dark:bg-[#131A17]">
                {(
                  [
                    { id: 'tasks', label: 'لیست کارها' },
                    { id: 'progress', label: 'حلقه پیشرفت' },
                    { id: 'compact', label: 'نوار فشرده' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setConfig((c) => ({ ...c, widgetType: item.id as WidgetType }))}
                    className={`py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                      config.widgetType === item.id
                        ? 'bg-white dark:bg-[#232F2A] text-[#1C2924] dark:text-[#E7EFEA] shadow-xs'
                        : 'text-[#6A7E75] dark:text-[#869B92]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Size */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#52665E] dark:text-[#96AAA1]">
                اندازه
              </label>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F6F8F7] dark:bg-[#131A17]">
                {(
                  [
                    { id: 'sm', label: 'کوچک' },
                    { id: 'md', label: 'متوسط' },
                    { id: 'lg', label: 'عریض' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setConfig((c) => ({ ...c, size: item.id as WidgetSize }))}
                    className={`py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                      config.size === item.id
                        ? 'bg-white dark:bg-[#232F2A] text-[#1C2924] dark:text-[#E7EFEA] shadow-xs'
                        : 'text-[#6A7E75] dark:text-[#869B92]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Theme */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#52665E] dark:text-[#96AAA1]">
                پوسته رنگی
              </label>
              <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#F6F8F7] dark:bg-[#131A17]">
                {(
                  [
                    { id: 'auto', label: 'خودکار' },
                    { id: 'light', label: 'روشن' },
                    { id: 'dark', label: 'تیره' },
                    { id: 'glass', label: 'شیشه‌ای' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setConfig((c) => ({ ...c, theme: item.id as WidgetTheme }))}
                    className={`py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                      config.theme === item.id
                        ? 'bg-white dark:bg-[#232F2A] text-[#1C2924] dark:text-[#E7EFEA] shadow-xs'
                        : 'text-[#6A7E75] dark:text-[#869B92]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Accent Color */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#52665E] dark:text-[#96AAA1]">
                رنگ آرامش‌بخش
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'sage', label: 'سبز اکالیپتوس', swatch: '#2D6A5B' },
                    { id: 'ocean', label: 'آبی آرام', swatch: '#2C637C' },
                    { id: 'slate', label: 'سنگی خنثی', swatch: '#4A5964' },
                    { id: 'ochre', label: 'کهربایی ملایم', swatch: '#9E6E2E' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setConfig((c) => ({ ...c, accent: item.id as WidgetAccent }))}
                    className={`px-3 py-2 rounded-xl border text-xs font-medium flex items-center gap-2 transition-colors ${
                      config.accent === item.id
                        ? 'border-[#2D6A5B] dark:border-[#56A891] bg-[#E6F2EE]/60 dark:bg-[#1E2F2A]/60 text-[#1C2924] dark:text-[#E7EFEA]'
                        : 'border-[#E4EBE7] dark:border-[#26332E] text-[#52665E] dark:text-[#96AAA1]'
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.swatch }}
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Max Tasks */}
            {config.widgetType !== 'compact' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#52665E] dark:text-[#96AAA1]">
                    تعداد کارهای قابل نمایش
                  </span>
                  <span className="tabular-nums font-semibold text-[#1C2924] dark:text-[#E7EFEA]">
                    {toPersianDigits(config.maxTasks)} مورد
                  </span>
                </div>
                <input
                  type="range"
                  min={VALIDATION_LIMITS.WIDGET_MAX_TASKS_MIN}
                  max={VALIDATION_LIMITS.WIDGET_MAX_TASKS_MAX}
                  value={config.maxTasks}
                  onChange={(e) =>
                    setConfig((c) => ({ ...c, maxTasks: Number(e.target.value) }))
                  }
                  className="w-full accent-[#2D6A5B] dark:accent-[#56A891]"
                />
              </div>
            )}

            {/* Toggles */}
            <div className="space-y-2.5 pt-2 border-t border-[#EDF2EF] dark:border-[#232F2A]">
              {(
                [
                  { key: 'showDate', label: 'نمایش تاریخ هجری شمسی' },
                  { key: 'showProgress', label: 'نمایش درصد و نوار پیشرفت' },
                  { key: 'showCopyButton', label: 'نمایش دکمه کپی کنار هر کار' },
                ] as const
              ).map((toggle) => (
                <label
                  key={toggle.key}
                  className="flex items-center justify-between gap-3 text-xs text-[#1C2924] dark:text-[#E7EFEA] cursor-pointer py-1"
                >
                  <span>{toggle.label}</span>
                  <input
                    type="checkbox"
                    checked={config[toggle.key]}
                    onChange={(e) =>
                      setConfig((c) => ({ ...c, [toggle.key]: e.target.checked }))
                    }
                    className="w-4 h-4 rounded accent-[#2D6A5B] dark:accent-[#56A891]"
                  />
                </label>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={!config.name.trim() || saving}
            className="w-full min-h-[42px] px-4 rounded-xl bg-[#2D6A5B] hover:bg-[#235548] dark:bg-[#3B8773] dark:hover:bg-[#317361] text-white text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
          >
            {saveDone ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
            <span>{saveDone ? 'ویجت ذخیره شد' : 'ذخیره در فهرست ویجت‌های من'}</span>
          </button>
        </section>

        {/* Live Preview & Export Panel (preview first on mobile) */}
        <div className="order-1 xl:order-2 space-y-5 min-w-0">
          {/* Interactive Live Preview Canvas */}
          <section className="bg-white dark:bg-[#18201D] border border-[#E4EBE7] dark:border-[#26332E] rounded-2xl overflow-hidden">
            <div className="p-4 sm:px-5 sm:py-3.5 border-b border-[#EDF2EF] dark:border-[#232F2A] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-[#1C2924] dark:text-[#E7EFEA]">
                  پیش‌نمایش زنده و تعاملی
                </h2>
                <p className="text-xs text-[#6A7E75] dark:text-[#869B92]">
                  می‌توانید کارها را مستقیماً داخل ویجت تیک بزنید یا کپی کنید
                </p>
              </div>

              <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => onPinWidget(pinnedWidget ? null : config)}
                  className={`min-h-[40px] px-3 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                    pinnedWidget
                      ? 'border-[#2D6A5B] dark:border-[#56A891] bg-[#E6F2EE] dark:bg-[#1E2F2A] text-[#2D6A5B] dark:text-[#6EC2A9]'
                      : 'border-[#E4EBE7] dark:border-[#26332E] text-[#52665E] dark:text-[#96AAA1] hover:bg-[#EDF2EF] dark:hover:bg-[#1E2824]'
                  }`}
                >
                  <Pin className="w-3.5 h-3.5 shrink-0" />
                  <span>{pinnedWidget ? 'حذف شناور' : 'پین شناور'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onLaunchStandalone(config)}
                  className="min-h-[40px] px-3 rounded-xl border border-[#E4EBE7] dark:border-[#26332E] text-xs font-medium text-[#52665E] dark:text-[#96AAA1] hover:bg-[#EDF2EF] dark:hover:bg-[#1E2824] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Maximize2 className="w-3.5 h-3.5 shrink-0" />
                  <span>نمای مستقل</span>
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-8 lg:p-10 bg-[#EEF3F0] dark:bg-[#0E1311] flex items-center justify-center min-h-[280px] sm:min-h-[340px]">
              <WidgetCard
                config={config}
                tasks={tasks}
                todayGregorianDate={todayGregorianDate}
                todayJalaliDate={todayJalaliDate}
                appIsDark={appIsDark}
                onToggleComplete={onToggleComplete}
                onQuickAdd={onQuickAddToday}
              />
            </div>
          </section>

          {/* Export: Embed Code + Standalone File Download */}
          <section className="bg-white dark:bg-[#18201D] border border-[#E4EBE7] dark:border-[#26332E] rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Code2 className="w-4 h-4 text-[#2D6A5B] dark:text-[#6EC2A9]" />
                <h2 className="text-sm font-semibold text-[#1C2924] dark:text-[#E7EFEA]">
                  خروجی و کد جاسازی ویجت
                </h2>
              </div>

              <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => void handleCopyUrl()}
                  className="min-h-[40px] px-3 rounded-xl border border-[#E4EBE7] dark:border-[#26332E] text-xs font-medium text-[#52665E] dark:text-[#96AAA1] hover:bg-[#EDF2EF] dark:hover:bg-[#1E2824] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  {copiedUrl ? <Check className="w-3.5 h-3.5 text-[#2D6A5B]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedUrl ? 'لینک کپی شد' : 'کپی لینک'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleCopyEmbed()}
                  className="min-h-[40px] px-3 rounded-xl border border-[#E4EBE7] dark:border-[#26332E] text-xs font-medium text-[#52665E] dark:text-[#96AAA1] hover:bg-[#EDF2EF] dark:hover:bg-[#1E2824] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  {copiedEmbed ? <Check className="w-3.5 h-3.5 text-[#2D6A5B]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedEmbed ? 'کد کپی شد' : 'کپی کد HTML'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadHtml}
                  className="col-span-2 sm:col-span-1 min-h-[40px] px-3.5 rounded-xl bg-[#EDF2EF] dark:bg-[#232F2A] hover:bg-[#E0E9E4] dark:hover:bg-[#2B3933] text-xs font-medium text-[#1C2924] dark:text-[#E7EFEA] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>دانلود فایل ویجت (.html)</span>
                </button>
              </div>
            </div>

            <pre className="font-mono-code text-xs p-3.5 rounded-xl bg-[#F6F8F7] dark:bg-[#111715] border border-[#E4EBE7] dark:border-[#26332E] text-[#35463F] dark:text-[#9CB0A7] overflow-x-auto leading-relaxed">
              {embedCode}
            </pre>
          </section>
        </div>
      </div>

      {/* Saved Widget Presets */}
      <section className="bg-white dark:bg-[#18201D] border border-[#E4EBE7] dark:border-[#26332E] rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#EDF2EF] dark:border-[#232F2A] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#1C2924] dark:text-[#E7EFEA]">
            ویجت‌های ذخیره‌شده
          </h2>
          <span className="text-xs text-[#6A7E75] dark:text-[#869B92] tabular-nums">
            {toPersianDigits(savedWidgets.length)} ویجت
          </span>
        </div>

        {savedWidgets.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#6A7E75] dark:text-[#869B92]">
            هنوز ویجتی ذخیره نکرده‌اید. پس از شخصی‌سازی ویجت در بالا، دکمه ذخیره را بزنید.
          </div>
        ) : (
          <ul className="divide-y divide-[#EDF2EF] dark:divide-[#232F2A]">
            {savedWidgets.map((preset) => (
              <li
                key={preset.id}
                className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-[#F9FBFA] dark:hover:bg-[#1B2420] transition-colors"
              >
                <div>
                  <div className="text-sm font-medium text-[#1C2924] dark:text-[#E7EFEA]">
                    {preset.name}
                  </div>
                  <div className="mt-0.5 text-xs text-[#6A7E75] dark:text-[#869B92] tabular-nums">
                    {preset.widgetType === 'tasks'
                      ? 'لیست کارها'
                      : preset.widgetType === 'progress'
                        ? 'حلقه پیشرفت'
                        : 'نوار فشرده'}{' '}
                    · حداکثر {toPersianDigits(preset.maxTasks)} کار
                  </div>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => loadPreset(preset)}
                    className="flex-1 sm:flex-initial min-h-[38px] px-3 rounded-xl border border-[#E4EBE7] dark:border-[#26332E] text-xs font-medium text-[#52665E] dark:text-[#96AAA1] hover:bg-[#EDF2EF] dark:hover:bg-[#232F2A] transition-colors"
                  >
                    ویرایش
                  </button>
                  <button
                    type="button"
                    onClick={() => onPinWidget(preset)}
                    className="flex-1 sm:flex-initial min-h-[38px] px-3 rounded-xl bg-[#E6F2EE] dark:bg-[#1E2F2A] text-xs font-medium text-[#2D6A5B] dark:text-[#6EC2A9] transition-colors"
                  >
                    پین شناور
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDeletePreset(preset.id)}
                    aria-label="حذف ویجت"
                    className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-[#6A7E75] hover:bg-[#F9EAEA] dark:hover:bg-[#312020] hover:text-[#B84A4A] transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
