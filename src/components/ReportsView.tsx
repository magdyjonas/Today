import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Check, ChevronLeft, ChevronRight, Copy } from 'lucide-react';
import { type DailyTask, type ReportPeriod, TASK_CATEGORIES } from '../types';
import {
  formatJalaliLong,
  formatJalaliMonthYear,
  formatJalaliShort,
  getJalaliMonthDays,
  getJalaliWeekDays,
  parseJalaliKey,
  PERSIAN_MONTHS,
  shiftGregorianKey,
  toPersianDigits,
} from '../utils/jalali';
import { copyToClipboard } from '../utils/clipboard';

interface ReportsViewProps {
  tasks: DailyTask[];
  todayJalaliDate: string;
  todayGregorianDate: string;
  isDark: boolean;
}

interface ChartPoint {
  label: string;
  completed: number;
  pending: number;
  total: number;
  rate: number;
}

export function ReportsView({
  tasks,
  todayJalaliDate,
  todayGregorianDate,
  isDark,
}: ReportsViewProps) {
  const todayParts = parseJalaliKey(todayJalaliDate);

  const [period, setPeriod] = useState<ReportPeriod>('weekly');
  const [anchorGregorian, setAnchorGregorian] = useState(todayGregorianDate);
  const [monthYear, setMonthYear] = useState({ jy: todayParts.jy, jm: todayParts.jm });
  const [selectedYear, setSelectedYear] = useState(todayParts.jy);
  const [copiedReport, setCopiedReport] = useState(false);

  // Calculate continuous active streak (days with >= 1 completed task going backward from today)
  const currentStreak = useMemo(() => {
    const completedDates = new Set(
      tasks.filter((t) => t.completed).map((t) => t.gregorianDate)
    );
    let streak = 0;
    let cursor = todayGregorianDate;
    if (!completedDates.has(cursor)) {
      cursor = shiftGregorianKey(cursor, -1).gregorianDate;
    }
    while (completedDates.has(cursor)) {
      streak += 1;
      cursor = shiftGregorianKey(cursor, -1).gregorianDate;
    }
    return streak;
  }, [tasks, todayGregorianDate]);

  // Period-specific dataset & labels
  const reportData = useMemo(() => {
    let periodTitle = '';
    let scopedTasks: DailyTask[] = [];
    let chartData: ChartPoint[] = [];

    if (period === 'daily') {
      const anchorJalali = tasks.find((t) => t.gregorianDate === anchorGregorian)?.jalaliDate;
      periodTitle = formatJalaliLong(anchorGregorian);
      scopedTasks = tasks.filter(
        (t) => t.gregorianDate === anchorGregorian || (anchorJalali && t.jalaliDate === anchorJalali)
      );

      // Breakdown by category for the daily bar chart
      chartData = TASK_CATEGORIES.map((cat) => {
        const items = scopedTasks.filter((t) => t.category === cat);
        const completed = items.filter((t) => t.completed).length;
        const total = items.length;
        return {
          label: cat,
          completed,
          pending: total - completed,
          total,
          rate: total > 0 ? Math.round((completed / total) * 100) : 0,
        };
      });
    } else if (period === 'weekly') {
      const weekDays = getJalaliWeekDays(anchorGregorian);
      periodTitle = `هفته ${formatJalaliShort(weekDays[0].jalaliDate)} تا ${formatJalaliShort(
        weekDays[6].jalaliDate
      )}`;
      const dateSet = new Set(weekDays.map((d) => d.gregorianDate));
      scopedTasks = tasks.filter((t) => dateSet.has(t.gregorianDate));

      chartData = weekDays.map((day) => {
        const items = scopedTasks.filter((t) => t.gregorianDate === day.gregorianDate);
        const completed = items.filter((t) => t.completed).length;
        const total = items.length;
        return {
          label: day.weekdayName,
          completed,
          pending: total - completed,
          total,
          rate: total > 0 ? Math.round((completed / total) * 100) : 0,
        };
      });
    } else if (period === 'monthly') {
      const monthDays = getJalaliMonthDays(monthYear.jy, monthYear.jm);
      const prefix = `${monthYear.jy}-${String(monthYear.jm).padStart(2, '0')}-`;
      periodTitle = formatJalaliMonthYear(monthYear.jy, monthYear.jm);
      scopedTasks = tasks.filter((t) => t.jalaliDate.startsWith(prefix));

      chartData = monthDays.map((d) => {
        const items = scopedTasks.filter((t) => t.jalaliDate === d.jalaliDate);
        const completed = items.filter((t) => t.completed).length;
        const total = items.length;
        return {
          label: toPersianDigits(d.day),
          completed,
          pending: total - completed,
          total,
          rate: total > 0 ? Math.round((completed / total) * 100) : 0,
        };
      });
    } else {
      const yearPrefix = `${selectedYear}-`;
      periodTitle = `سال ${toPersianDigits(selectedYear)} هجری شمسی`;
      scopedTasks = tasks.filter((t) => t.jalaliDate.startsWith(yearPrefix));

      chartData = PERSIAN_MONTHS.map((monthName, idx) => {
        const mPrefix = `${selectedYear}-${String(idx + 1).padStart(2, '0')}-`;
        const items = scopedTasks.filter((t) => t.jalaliDate.startsWith(mPrefix));
        const completed = items.filter((t) => t.completed).length;
        const total = items.length;
        return {
          label: monthName,
          completed,
          pending: total - completed,
          total,
          rate: total > 0 ? Math.round((completed / total) * 100) : 0,
        };
      });
    }

    const total = scopedTasks.length;
    const completed = scopedTasks.filter((t) => t.completed).length;
    const pending = total - completed;
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

    const categoryStats = TASK_CATEGORIES.map((cat) => {
      const items = scopedTasks.filter((t) => t.category === cat);
      const done = items.filter((t) => t.completed).length;
      return {
        category: cat,
        total: items.length,
        completed: done,
        rate: items.length > 0 ? Math.round((done / items.length) * 100) : 0,
      };
    }).sort((a, b) => b.total - a.total);

    const activeDaysCount = new Set(
      scopedTasks.filter((t) => t.completed).map((t) => t.jalaliDate)
    ).size;

    const bestPoint = chartData.reduce<ChartPoint | null>((best, point) => {
      if (point.completed === 0) return best;
      if (!best || point.completed > best.completed) return point;
      return best;
    }, null);

    return {
      periodTitle,
      scopedTasks,
      chartData,
      total,
      completed,
      pending,
      completionRate,
      categoryStats,
      activeDaysCount,
      bestPoint,
    };
  }, [period, anchorGregorian, monthYear, selectedYear, tasks]);

  const handleShiftPeriod = (delta: number) => {
    if (period === 'daily') {
      setAnchorGregorian((cur) => shiftGregorianKey(cur, delta).gregorianDate);
    } else if (period === 'weekly') {
      setAnchorGregorian((cur) => shiftGregorianKey(cur, delta * 7).gregorianDate);
    } else if (period === 'monthly') {
      setMonthYear((cur) => {
        let m = cur.jm + delta;
        let y = cur.jy;
        if (m < 1) {
          m = 12;
          y -= 1;
        } else if (m > 12) {
          m = 1;
          y += 1;
        }
        return { jy: y, jm: m };
      });
    } else {
      setSelectedYear((y) => y + delta);
    }
  };

  const handleResetToCurrent = () => {
    setAnchorGregorian(todayGregorianDate);
    setMonthYear({ jy: todayParts.jy, jm: todayParts.jm });
    setSelectedYear(todayParts.jy);
  };

  const handleCopyReport = async () => {
    const periodLabelMap: Record<ReportPeriod, string> = {
      daily: 'گزارش روزانه',
      weekly: 'گزارش هفتگی',
      monthly: 'گزارش ماهانه',
      yearly: 'گزارش سالانه',
    };
    const text = [
      `${periodLabelMap[period]} امروز — ${reportData.periodTitle}`,
      `کل کارها: ${toPersianDigits(reportData.total)}`,
      `انجام‌شده: ${toPersianDigits(reportData.completed)} (${toPersianDigits(reportData.completionRate)}٪)`,
      `باقی‌مانده: ${toPersianDigits(reportData.pending)}`,
      `تداوم روزهای فعال: ${toPersianDigits(currentStreak)} روز`,
    ].join('\n');

    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedReport(true);
      window.setTimeout(() => setCopiedReport(false), 1800);
    }
  };

  const completedFill = isDark ? '#56A891' : '#2D6A5B';
  const pendingFill = isDark ? '#2B3934' : '#DCE5E0';
  const gridStroke = isDark ? '#232F2A' : '#EDF2EF';
  const axisColor = isDark ? '#869B92' : '#6A7E75';

  return (
    <div className="space-y-5">
      {/* Period Selector & Range Navigation */}
      <section className="bg-white dark:bg-[#18201D] border border-[#E4EBE7] dark:border-[#26332E] rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h1 className="text-lg sm:text-xl font-semibold text-[#1C2924] dark:text-[#E7EFEA]">
                گزارش عملکرد
              </h1>
              <p className="mt-0.5 text-xs text-[#6A7E75] dark:text-[#869B92]">
                نمای پیشرفت بر اساس تقویم هجری شمسی
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleCopyReport()}
              className="sm:hidden min-h-[40px] px-3 rounded-xl border border-[#E4EBE7] dark:border-[#26332E] text-xs font-medium text-[#52665E] dark:text-[#96AAA1] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              {copiedReport ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#2D6A5B] dark:text-[#6EC2A9]" />
                  <span className="text-[#2D6A5B] dark:text-[#6EC2A9]">کپی شد</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>کپی</span>
                </>
              )}
            </button>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            {/* Period Switcher — full-width 4-col grid on mobile */}
            <div className="grid grid-cols-4 sm:inline-flex items-center gap-1 p-1 rounded-xl bg-[#F6F8F7] dark:bg-[#131A17] w-full sm:w-auto">
              {(
                [
                  { id: 'daily', label: 'روزانه' },
                  { id: 'weekly', label: 'هفتگی' },
                  { id: 'monthly', label: 'ماهانه' },
                  { id: 'yearly', label: 'سالانه' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPeriod(tab.id)}
                  className={`min-h-[38px] px-2 sm:px-3.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    period === tab.id
                      ? 'bg-white dark:bg-[#232F2A] text-[#1C2924] dark:text-[#E7EFEA] shadow-xs'
                      : 'text-[#6A7E75] dark:text-[#869B92] hover:text-[#1C2924] dark:hover:text-[#E7EFEA]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => void handleCopyReport()}
              className="hidden sm:inline-flex min-h-[40px] px-3.5 rounded-xl border border-[#E4EBE7] dark:border-[#26332E] text-xs font-medium text-[#52665E] dark:text-[#96AAA1] hover:bg-[#EDF2EF] dark:hover:bg-[#1E2824] items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              {copiedReport ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#2D6A5B] dark:text-[#6EC2A9]" />
                  <span className="text-[#2D6A5B] dark:text-[#6EC2A9]">کپی شد</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>کپی خلاصه</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="pt-3 border-t border-[#EDF2EF] dark:border-[#232F2A] flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => handleShiftPeriod(-1)}
              aria-label="بازه قبل"
              className="w-10 h-10 flex items-center justify-center rounded-xl border border-[#E4EBE7] dark:border-[#26332E] text-[#52665E] dark:text-[#96AAA1] hover:bg-[#EDF2EF] dark:hover:bg-[#1E2824] transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleResetToCurrent}
              className="min-h-[40px] px-2.5 sm:px-3 rounded-xl text-xs font-medium text-[#2D6A5B] dark:text-[#6EC2A9] hover:bg-[#E6F2EE] dark:hover:bg-[#1E2F2A] transition-colors whitespace-nowrap"
            >
              بازه جاری
            </button>
            <button
              type="button"
              onClick={() => handleShiftPeriod(1)}
              aria-label="بازه بعد"
              className="w-10 h-10 flex items-center justify-center rounded-xl border border-[#E4EBE7] dark:border-[#26332E] text-[#52665E] dark:text-[#96AAA1] hover:bg-[#EDF2EF] dark:hover:bg-[#1E2824] transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>

          <span className="text-xs sm:text-sm font-semibold text-[#1C2924] dark:text-[#E7EFEA] tabular-nums truncate">
            {reportData.periodTitle}
          </span>
        </div>
      </section>

      {/* 4-Column Full-Width KPI Strip (2x2 on Mobile, 4x1 on Desktop) */}
      <section className="bg-white dark:bg-[#18201D] border border-[#E4EBE7] dark:border-[#26332E] rounded-2xl grid grid-cols-2 lg:grid-cols-4 overflow-hidden">
        <div className="p-4 sm:p-5 border-b lg:border-b-0 border-l border-[#EDF2EF] dark:border-[#232F2A]">
          <div className="text-xs text-[#6A7E75] dark:text-[#869B92]">نرخ تکمیل</div>
          <div className="mt-1.5 text-xl sm:text-2xl font-semibold text-[#2D6A5B] dark:text-[#6EC2A9] tabular-nums">
            {toPersianDigits(reportData.completionRate)}٪
          </div>
          <div className="mt-1 text-[11px] sm:text-xs text-[#6A7E75] dark:text-[#869B92] tabular-nums">
            {toPersianDigits(reportData.completed)} از {toPersianDigits(reportData.total)} کار
          </div>
        </div>

        <div className="p-4 sm:p-5 border-b lg:border-b-0 lg:border-l border-[#EDF2EF] dark:border-[#232F2A]">
          <div className="text-xs text-[#6A7E75] dark:text-[#869B92]">انجام‌شده</div>
          <div className="mt-1.5 text-xl sm:text-2xl font-semibold text-[#1C2924] dark:text-[#E7EFEA] tabular-nums">
            {toPersianDigits(reportData.completed)}
          </div>
          <div className="mt-1 text-[11px] sm:text-xs text-[#6A7E75] dark:text-[#869B92] tabular-nums">
            مانده: {toPersianDigits(reportData.pending)} مورد
          </div>
        </div>

        <div className="p-4 sm:p-5 border-l border-[#EDF2EF] dark:border-[#232F2A]">
          <div className="text-xs text-[#6A7E75] dark:text-[#869B92]">تداوم فعال</div>
          <div className="mt-1.5 text-xl sm:text-2xl font-semibold text-[#1C2924] dark:text-[#E7EFEA] tabular-nums">
            {toPersianDigits(currentStreak)} روز
          </div>
          <div className="mt-1 text-[11px] sm:text-xs text-[#6A7E75] dark:text-[#869B92] tabular-nums">
            فعال در بازه: {toPersianDigits(reportData.activeDaysCount)}
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-xs text-[#6A7E75] dark:text-[#869B92]">بهترین عملکرد</div>
          <div className="mt-1.5 text-base sm:text-lg font-semibold text-[#1C2924] dark:text-[#E7EFEA] truncate">
            {reportData.bestPoint ? reportData.bestPoint.label : '—'}
          </div>
          <div className="mt-1 text-[11px] sm:text-xs text-[#6A7E75] dark:text-[#869B92] tabular-nums truncate">
            {reportData.bestPoint
              ? `${toPersianDigits(reportData.bestPoint.completed)} کار تکمیل‌شده`
              : 'داده‌ای ثبت نشده'}
          </div>
        </div>
      </section>

      {/* Main Chart + Category Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-6 items-stretch">
        <section className="bg-white dark:bg-[#18201D] border border-[#E4EBE7] dark:border-[#26332E] rounded-2xl p-5 flex flex-col">
          <div className="flex items-center justify-between gap-3 mb-5">
            <h2 className="text-sm font-semibold text-[#1C2924] dark:text-[#E7EFEA]">
              {period === 'daily' && 'عملکرد روزانه به تفکیک دسته‌بندی'}
              {period === 'weekly' && 'روند تکمیل کارها در روزهای هفته'}
              {period === 'monthly' && 'نمودار پیشرفت روزهای ماه شمسی'}
              {period === 'yearly' && 'عملکرد ماهانه در طول سال شمسی'}
            </h2>
            <div className="flex items-center gap-4 text-xs text-[#6A7E75] dark:text-[#869B92]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#2D6A5B] dark:bg-[#56A891]" />
                <span>انجام‌شده</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#DCE5E0] dark:bg-[#2B3934]" />
                <span>باقی‌مانده</span>
              </span>
            </div>
          </div>

          <div className="h-[235px] sm:h-[290px] w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={reportData.chartData}
                margin={{ top: 8, right: 8, left: -16, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: axisColor, fontSize: 11, fontFamily: 'Vazirmatn' }}
                  axisLine={false}
                  tickLine={false}
                  interval={period === 'monthly' ? 2 : 0}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: axisColor, fontSize: 11, fontFamily: 'Vazirmatn' }}
                  tickFormatter={(v) => toPersianDigits(v)}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.03)' }}
                  content={({ active, payload, label }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const row = payload[0].payload as ChartPoint;
                    return (
                      <div
                        dir="rtl"
                        className="rounded-xl bg-white dark:bg-[#1E2824] border border-[#E4EBE7] dark:border-[#2E3E38] px-3.5 py-2.5 shadow-sm text-xs space-y-1"
                      >
                        <div className="font-semibold text-[#1C2924] dark:text-[#E7EFEA]">
                          {label}
                        </div>
                        <div className="text-[#2D6A5B] dark:text-[#6EC2A9] tabular-nums">
                          انجام‌شده: {toPersianDigits(row.completed)}
                        </div>
                        <div className="text-[#6A7E75] dark:text-[#96AAA1] tabular-nums">
                          باقی‌مانده: {toPersianDigits(row.pending)}
                        </div>
                        <div className="text-[#52665E] dark:text-[#B5C6BE] tabular-nums pt-1 border-t border-[#EDF2EF] dark:border-[#2B3934]">
                          نرخ تکمیل: {toPersianDigits(row.rate)}٪
                        </div>
                      </div>
                    );
                  }}
                />
                <Bar
                  dataKey="completed"
                  stackId="a"
                  fill={completedFill}
                  radius={[0, 0, 4, 4]}
                  maxBarSize={28}
                />
                <Bar
                  dataKey="pending"
                  stackId="a"
                  fill={pendingFill}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Category Breakdown */}
        <section className="bg-white dark:bg-[#18201D] border border-[#E4EBE7] dark:border-[#26332E] rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[#1C2924] dark:text-[#E7EFEA] mb-4">
              توزیع بر اساس دسته‌بندی
            </h2>
            <div className="space-y-4">
              {reportData.categoryStats.map((stat) => (
                <div key={stat.category} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#1C2924] dark:text-[#E7EFEA]">
                      {stat.category}
                    </span>
                    <span className="text-[#6A7E75] dark:text-[#869B92] tabular-nums">
                      {toPersianDigits(stat.completed)} / {toPersianDigits(stat.total)} ({toPersianDigits(stat.rate)}٪)
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#EDF2EF] dark:bg-[#232F2A] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#2D6A5B] dark:bg-[#56A891] transition-transform duration-300 origin-right"
                      style={{ transform: `scaleX(${stat.rate / 100})` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-[#EDF2EF] dark:border-[#232F2A] text-xs text-[#6A7E75] dark:text-[#869B92] leading-relaxed">
            این آمار شامل تمام کارهای ثبت‌شده در بازه انتخابی (اعم از فعال و آرشیوشده) است.
          </div>
        </section>
      </div>

      {/* Detailed Breakdown Table (Especially helpful for Yearly & Weekly overview) */}
      <section className="bg-white dark:bg-[#18201D] border border-[#E4EBE7] dark:border-[#26332E] rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#EDF2EF] dark:border-[#232F2A]">
          <h2 className="text-sm font-semibold text-[#1C2924] dark:text-[#E7EFEA]">
            جدول جزئیات عملکرد {reportData.periodTitle}
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-right">
            <thead>
              <tr className="border-b border-[#EDF2EF] dark:border-[#232F2A] text-[#6A7E75] dark:text-[#869B92]">
                <th className="px-3 sm:px-5 py-3 font-medium whitespace-nowrap">
                  {period === 'daily'
                    ? 'دسته'
                    : period === 'yearly'
                      ? 'ماه شمسی'
                      : 'روز'}
                </th>
                <th className="px-3 sm:px-5 py-3 font-medium whitespace-nowrap">کل</th>
                <th className="px-3 sm:px-5 py-3 font-medium whitespace-nowrap">انجام‌شده</th>
                <th className="px-3 sm:px-5 py-3 font-medium whitespace-nowrap">مانده</th>
                <th className="px-3 sm:px-5 py-3 font-medium whitespace-nowrap">تکمیل</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF2EF] dark:divide-[#232F2A]">
              {reportData.chartData
                .filter((r) => period !== 'monthly' || r.total > 0)
                .map((row) => (
                  <tr
                    key={row.label}
                    className="hover:bg-[#F9FBFA] dark:hover:bg-[#1B2420] transition-colors"
                  >
                    <td className="px-3 sm:px-5 py-3 font-medium text-[#1C2924] dark:text-[#E7EFEA] whitespace-nowrap">
                      {period === 'monthly'
                        ? `${row.label} ${PERSIAN_MONTHS[monthYear.jm - 1]}`
                        : row.label}
                    </td>
                    <td className="px-3 sm:px-5 py-3 tabular-nums text-[#52665E] dark:text-[#96AAA1]">
                      {toPersianDigits(row.total)}
                    </td>
                    <td className="px-3 sm:px-5 py-3 tabular-nums text-[#2D6A5B] dark:text-[#6EC2A9] font-medium">
                      {toPersianDigits(row.completed)}
                    </td>
                    <td className="px-3 sm:px-5 py-3 tabular-nums text-[#6A7E75] dark:text-[#869B92]">
                      {toPersianDigits(row.pending)}
                    </td>
                    <td className="px-3 sm:px-5 py-3 tabular-nums">
                      <div className="flex items-center gap-2.5">
                        <span className="w-9 text-[#1C2924] dark:text-[#E7EFEA]">
                          {toPersianDigits(row.rate)}٪
                        </span>
                        <div className="w-24 h-1.5 rounded-full bg-[#EDF2EF] dark:bg-[#232F2A] overflow-hidden hidden sm:block">
                          <div
                            className="h-full rounded-full bg-[#2D6A5B] dark:bg-[#56A891] origin-right"
                            style={{ transform: `scaleX(${row.rate / 100})` }}
                          />
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}
              {period === 'monthly' &&
                reportData.chartData.every((r) => r.total === 0) && (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-5 py-8 text-center text-[#6A7E75] dark:text-[#869B92]"
                    >
                      در این ماه هنوز کاری ثبت نشده است.
                    </td>
                  </tr>
                )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
