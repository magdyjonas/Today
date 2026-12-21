import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  formatJalaliMonthYear,
  getJalaliMonthGrid,
  parseJalaliKey,
  PERSIAN_WEEKDAYS_SHORT,
  toPersianDigits,
} from '../utils/jalali';

interface JalaliCalendarProps {
  selectedJalaliDate: string;
  todayJalaliDate: string;
  taskCountByJalaliDate: Record<string, { total: number; completed: number }>;
  onSelectDate: (jalaliDate: string, gregorianDate: string) => void;
}

export function JalaliCalendar({
  selectedJalaliDate,
  todayJalaliDate,
  taskCountByJalaliDate,
  onSelectDate,
}: JalaliCalendarProps) {
  const initial = parseJalaliKey(selectedJalaliDate);
  const [viewYear, setViewYear] = useState(initial.jy);
  const [viewMonth, setViewMonth] = useState(initial.jm);

  const cells = useMemo(() => getJalaliMonthGrid(viewYear, viewMonth), [viewYear, viewMonth]);

  const handlePrevMonth = () => {
    if (viewMonth === 1) {
      setViewYear((y) => y - 1);
      setViewMonth(12);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 12) {
      setViewYear((y) => y + 1);
      setViewMonth(1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleJumpToday = () => {
    const t = parseJalaliKey(todayJalaliDate);
    setViewYear(t.jy);
    setViewMonth(t.jm);
  };

  return (
    <div className="bg-white dark:bg-[#18201D] border border-[#E4EBE7] dark:border-[#26332E] rounded-2xl p-4">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm font-semibold text-[#1C2924] dark:text-[#E7EFEA]">
          {formatJalaliMonthYear(viewYear, viewMonth)}
        </h2>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handlePrevMonth}
            aria-label="ماه قبل"
            className="w-8 h-8 flex items-center justify-center rounded-lg text-[#52665E] dark:text-[#96AAA1] hover:bg-[#EDF2EF] dark:hover:bg-[#1E2824] transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleJumpToday}
            className="px-2 py-1 text-xs font-medium rounded-lg text-[#2D6A5B] dark:text-[#56A891] hover:bg-[#E6F2EE] dark:hover:bg-[#1E2E29] transition-colors whitespace-nowrap"
          >
            امروز
          </button>
          <button
            type="button"
            onClick={handleNextMonth}
            aria-label="ماه بعد"
            className="w-8 h-8 flex items-center justify-center rounded-lg text-[#52665E] dark:text-[#96AAA1] hover:bg-[#EDF2EF] dark:hover:bg-[#1E2824] transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Weekday headers (Saturday to Friday, RTL right to left) */}
      <div className="grid grid-cols-7 gap-1 mb-1.5">
        {PERSIAN_WEEKDAYS_SHORT.map((wd, idx) => (
          <div
            key={wd}
            className={`text-center text-xs font-medium py-1 ${
              idx === 6
                ? 'text-[#B84A4A] dark:text-[#DF8383]'
                : 'text-[#6A7E75] dark:text-[#7E948A]'
            }`}
          >
            {wd}
          </div>
        ))}
      </div>

      {/* Day cells */}
      <div className="grid grid-cols-7 gap-1">
        {cells.map((cell, index) => {
          if (!cell) {
            return <div key={`empty_${index}`} className="h-9" />;
          }
          const isSelected = cell.jalaliDate === selectedJalaliDate;
          const isToday = cell.jalaliDate === todayJalaliDate;
          const counts = taskCountByJalaliDate[cell.jalaliDate];
          const hasTasks = counts && counts.total > 0;
          const allDone = hasTasks && counts.completed === counts.total;

          return (
            <button
              key={cell.jalaliDate}
              type="button"
              onClick={() => onSelectDate(cell.jalaliDate, cell.gregorianDate)}
              className={`relative h-9 rounded-lg text-xs tabular-nums flex flex-col items-center justify-center transition-colors ${
                isSelected
                  ? 'bg-[#2D6A5B] dark:bg-[#3B8773] text-white font-semibold'
                  : isToday
                    ? 'bg-[#E6F2EE] dark:bg-[#1E2F2A] text-[#2D6A5B] dark:text-[#6EC2A9] font-semibold'
                    : 'text-[#1C2924] dark:text-[#D5E1DB] hover:bg-[#EDF2EF] dark:hover:bg-[#1E2824]'
              }`}
            >
              <span>{toPersianDigits(cell.day)}</span>
              {hasTasks && (
                <span
                  aria-hidden="true"
                  className={`w-1 h-1 rounded-full mt-0.5 ${
                    isSelected
                      ? 'bg-white/85'
                      : allDone
                        ? 'bg-[#2D6A5B] dark:bg-[#56A891]'
                        : 'bg-[#B47B2B] dark:bg-[#D6A04E]'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-4 pt-3 border-t border-[#EDF2EF] dark:border-[#232F2A] flex items-center justify-between text-xs text-[#6A7E75] dark:text-[#869B92]">
        <span>دارای کار انجام‌شده / در انتظار</span>
        <span className="tabular-nums">تقویم هجری شمسی</span>
      </div>
    </div>
  );
}
