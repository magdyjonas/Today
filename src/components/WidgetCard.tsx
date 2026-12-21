import { useState } from 'react';
import { Check, Copy, Plus } from 'lucide-react';
import {
  type DailyTask,
  type WidgetAccent,
  type WidgetSize,
  type WidgetTheme,
  type WidgetType,
} from '../types';
import { formatJalaliLong, toPersianDigits } from '../utils/jalali';
import { copyToClipboard } from '../utils/clipboard';

export interface WidgetRenderOptions {
  name: string;
  widgetType: WidgetType;
  size: WidgetSize;
  theme: WidgetTheme;
  accent: WidgetAccent;
  maxTasks: number;
  showDate: boolean;
  showProgress: boolean;
  showCopyButton: boolean;
}

interface WidgetCardProps {
  config: WidgetRenderOptions;
  tasks: DailyTask[];
  todayGregorianDate: string;
  todayJalaliDate: string;
  appIsDark: boolean;
  onToggleComplete?: (task: DailyTask) => Promise<void>;
  onQuickAdd?: (title: string) => Promise<boolean>;
}

const ACCENT_MAP: Record<
  WidgetAccent,
  { solid: string; solidDark: string; soft: string; text: string; ring: string }
> = {
  sage: {
    solid: '#2D6A5B',
    solidDark: '#56A891',
    soft: 'rgba(45, 106, 91, 0.12)',
    text: '#2D6A5B',
    ring: '#56A891',
  },
  ocean: {
    solid: '#2C637C',
    solidDark: '#5DA0BD',
    soft: 'rgba(44, 99, 124, 0.12)',
    text: '#2C637C',
    ring: '#5DA0BD',
  },
  slate: {
    solid: '#4A5964',
    solidDark: '#8AA0AE',
    soft: 'rgba(74, 89, 100, 0.12)',
    text: '#4A5964',
    ring: '#8AA0AE',
  },
  ochre: {
    solid: '#9E6E2E',
    solidDark: '#D1A054',
    soft: 'rgba(158, 110, 46, 0.14)',
    text: '#9E6E2E',
    ring: '#D1A054',
  },
};

const WIDTH_CLASS: Record<WidgetSize, string> = {
  sm: 'max-w-[290px]',
  md: 'max-w-[370px]',
  lg: 'max-w-[470px]',
};

export function WidgetCard({
  config,
  tasks,
  todayGregorianDate,
  todayJalaliDate,
  appIsDark,
  onToggleComplete,
  onQuickAdd,
}: WidgetCardProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [quickTitle, setQuickTitle] = useState('');

  const todayTasks = tasks.filter(
    (t) => !t.archived && t.jalaliDate === todayJalaliDate
  );
  const completedCount = todayTasks.filter((t) => t.completed).length;
  const totalCount = todayTasks.length;
  const pct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  const visibleTasks = todayTasks.slice(0, config.maxTasks);

  const effectiveDark =
    config.theme === 'dark' || (config.theme === 'auto' && appIsDark);
  const isGlass = config.theme === 'glass';
  const accent = ACCENT_MAP[config.accent];
  const activeColor = effectiveDark || isGlass ? accent.solidDark : accent.solid;

  const surfaceClass = isGlass
    ? effectiveDark || appIsDark
      ? 'bg-[#18201D]/80 backdrop-blur-md border-[#33443D]/70 text-[#E7EFEA]'
      : 'bg-white/80 backdrop-blur-md border-[#D4E0DA]/80 text-[#1C2924]'
    : effectiveDark
      ? 'bg-[#161E1B] border-[#26332E] text-[#E7EFEA]'
      : 'bg-white border-[#E2EAE6] text-[#1C2924]';

  const mutedTextClass =
    effectiveDark || (isGlass && appIsDark)
      ? 'text-[#8EA39A]'
      : 'text-[#62756D]';

  const dividerClass =
    effectiveDark || (isGlass && appIsDark)
      ? 'border-[#24312C]'
      : 'border-[#EDF2EF]';

  const handleCopy = async (task: DailyTask) => {
    const ok = await copyToClipboard(task.notes ? `${task.title}\n${task.notes}` : task.title);
    if (ok) {
      setCopiedId(task.id);
      window.setTimeout(() => setCopiedId((cur) => (cur === task.id ? null : cur)), 1500);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim() || !onQuickAdd) return;
    const ok = await onQuickAdd(quickTitle);
    if (ok) setQuickTitle('');
  };

  // Compact horizontal widget mode
  if (config.widgetType === 'compact') {
    const nextPending = todayTasks.find((t) => !t.completed);
    return (
      <div
        dir="rtl"
        className={`w-full ${WIDTH_CLASS[config.size]} rounded-2xl border p-4 shadow-xs transition-colors ${surfaceClass}`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            {config.showDate && (
              <div className={`text-[11px] mb-1 truncate ${mutedTextClass}`}>
                {formatJalaliLong(todayGregorianDate)}
              </div>
            )}
            <div className="text-sm font-semibold truncate">
              {nextPending ? nextPending.title : 'تمام کارهای امروز انجام شده‌اند'}
            </div>
            {config.showProgress && (
              <div className={`mt-1 text-xs tabular-nums ${mutedTextClass}`}>
                {toPersianDigits(completedCount)} از {toPersianDigits(totalCount)} انجام‌شده ({toPersianDigits(pct)}٪)
              </div>
            )}
          </div>

          {nextPending && config.showCopyButton && (
            <button
              type="button"
              onClick={() => void handleCopy(nextPending)}
              title="کپی کار بعدی"
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors"
              style={{ backgroundColor: accent.soft, color: activeColor }}
            >
              {copiedId === nextPending.id ? (
                <Check className="w-4 h-4" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </button>
          )}
        </div>
      </div>
    );
  }

  // Progress Ring widget mode
  if (config.widgetType === 'progress') {
    const radius = 34;
    const circumference = 2 * Math.PI * radius;
    const strokeOffset = circumference * (1 - pct / 100);

    return (
      <div
        dir="rtl"
        className={`w-full ${WIDTH_CLASS[config.size]} rounded-2xl border p-5 shadow-xs transition-colors ${surfaceClass}`}
      >
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="text-sm font-semibold truncate">{config.name || 'امروز'}</div>
            {config.showDate && (
              <div className={`text-xs ${mutedTextClass}`}>
                {formatJalaliLong(todayGregorianDate)}
              </div>
            )}
            <div className={`pt-2 text-xs tabular-nums ${mutedTextClass}`}>
              انجام‌شده: {toPersianDigits(completedCount)} · باقی‌مانده:{' '}
              {toPersianDigits(totalCount - completedCount)}
            </div>
          </div>

          <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
            <svg className="w-20 h-20 -rotate-90" viewBox="0 0 84 84">
              <circle
                cx="42"
                cy="42"
                r={radius}
                fill="none"
                stroke={effectiveDark ? '#24312C' : '#E8EFEA'}
                strokeWidth="7"
              />
              <circle
                cx="42"
                cy="42"
                r={radius}
                fill="none"
                stroke={activeColor}
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeOffset}
              />
            </svg>
            <span className="absolute text-sm font-semibold tabular-nums">
              {toPersianDigits(pct)}٪
            </span>
          </div>
        </div>

        {visibleTasks.length > 0 && (
          <ul className={`mt-4 pt-3 border-t ${dividerClass} space-y-2`}>
            {visibleTasks.slice(0, Math.min(3, config.maxTasks)).map((task) => (
              <li key={task.id} className="flex items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => onToggleComplete && void onToggleComplete(task)}
                  className="flex items-center gap-2 min-w-0 flex-1 text-right"
                >
                  <span
                    className="w-4 h-4 rounded-sm border flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: task.completed ? activeColor : 'transparent',
                      borderColor: task.completed
                        ? activeColor
                        : effectiveDark
                          ? '#374841'
                          : '#C5D3CC',
                    }}
                  >
                    {task.completed && <Check className="w-3 h-3 text-white stroke-[2.5]" />}
                  </span>
                  <span className={`truncate ${task.completed ? `line-through ${mutedTextClass}` : ''}`}>
                    {task.title}
                  </span>
                </button>
                {config.showCopyButton && (
                  <button
                    type="button"
                    onClick={() => void handleCopy(task)}
                    aria-label="کپی کار"
                    className={`p-1 rounded-md shrink-0 ${mutedTextClass} hover:opacity-80`}
                  >
                    {copiedId === task.id ? (
                      <Check className="w-3.5 h-3.5" style={{ color: activeColor }} />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  // Standard Daily Tasks Widget mode
  return (
    <div
      dir="rtl"
      className={`w-full ${WIDTH_CLASS[config.size]} rounded-2xl border p-4 shadow-xs transition-colors ${surfaceClass}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-sm font-semibold truncate">{config.name || 'کارهای امروز'}</div>
          {config.showDate && (
            <div className={`text-[11px] mt-0.5 ${mutedTextClass}`}>
              {formatJalaliLong(todayGregorianDate)}
            </div>
          )}
        </div>
        {config.showProgress && (
          <span
            className="text-xs font-semibold tabular-nums shrink-0"
            style={{ color: activeColor }}
          >
            {toPersianDigits(pct)}٪
          </span>
        )}
      </div>

      {config.showProgress && (
        <div
          className={`mt-3 h-1.5 rounded-full overflow-hidden ${
            effectiveDark ? 'bg-[#24312C]' : 'bg-[#EDF2EF]'
          }`}
        >
          <div
            className="h-full rounded-full transition-transform duration-300 origin-right"
            style={{ backgroundColor: activeColor, transform: `scaleX(${pct / 100})` }}
          />
        </div>
      )}

      <ul className={`mt-3 pt-2 border-t ${dividerClass} divide-y ${dividerClass}`}>
        {visibleTasks.length === 0 ? (
          <li className={`py-4 text-center text-xs ${mutedTextClass}`}>
            کاری برای امروز ثبت نشده است
          </li>
        ) : (
          visibleTasks.map((task) => (
            <li key={task.id} className="py-2 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onToggleComplete && void onToggleComplete(task)}
                className="flex items-center gap-2.5 min-w-0 flex-1 text-right"
              >
                <span
                  className="w-4 h-4 rounded-sm border flex items-center justify-center shrink-0 transition-colors"
                  style={{
                    backgroundColor: task.completed ? activeColor : 'transparent',
                    borderColor: task.completed
                      ? activeColor
                      : effectiveDark
                        ? '#374841'
                        : '#C5D3CC',
                  }}
                >
                  {task.completed && <Check className="w-3 h-3 text-white stroke-[2.5]" />}
                </span>
                <span
                  className={`text-xs truncate ${
                    task.completed ? `line-through ${mutedTextClass}` : ''
                  }`}
                >
                  {task.title}
                </span>
              </button>

              {config.showCopyButton && (
                <button
                  type="button"
                  onClick={() => void handleCopy(task)}
                  aria-label="کپی کار"
                  className={`p-1 rounded-md shrink-0 ${mutedTextClass} hover:opacity-80`}
                >
                  {copiedId === task.id ? (
                    <Check className="w-3.5 h-3.5" style={{ color: activeColor }} />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
            </li>
          ))
        )}
      </ul>

      {onQuickAdd && (
        <form onSubmit={handleAdd} className={`mt-2 pt-2.5 border-t ${dividerClass} flex gap-1.5`}>
          <input
            type="text"
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            placeholder="افزودن سریع کار..."
            className={`flex-1 min-w-0 h-8 px-2.5 rounded-lg text-xs border focus:outline-none ${
              effectiveDark
                ? 'bg-[#111715] border-[#26332E] text-[#E7EFEA] placeholder:text-[#667A71]'
                : 'bg-[#F6F8F7] border-[#E2EAE6] text-[#1C2924] placeholder:text-[#7E9289]'
            }`}
          />
          <button
            type="submit"
            disabled={!quickTitle.trim()}
            aria-label="افزودن سریع"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-white disabled:opacity-40 shrink-0"
            style={{ backgroundColor: activeColor }}
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </form>
      )}
    </div>
  );
}
