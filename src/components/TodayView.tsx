import React, { useMemo, useState } from 'react';
import {
  Archive,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  type DailyTask,
  type NewTaskInput,
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  type TaskCategory,
  type TaskPriority,
  type UpdateTaskInput,
  VALIDATION_LIMITS,
} from '../types';
import {
  formatJalaliLong,
  formatJalaliMedium,
  formatRelativeDayLabel,
  getJalaliWeekDays,
  parseJalaliKey,
  PERSIAN_WEEKDAYS_SHORT,
  shiftGregorianKey,
  toPersianDigits,
} from '../utils/jalali';
import { copyToClipboard } from '../utils/clipboard';
import { JalaliCalendar } from './JalaliCalendar';

interface TodayViewProps {
  tasks: DailyTask[];
  loading: boolean;
  selectedJalaliDate: string;
  selectedGregorianDate: string;
  todayJalaliDate: string;
  todayGregorianDate: string;
  onSelectDate: (jalaliDate: string, gregorianDate: string) => void;
  onAddTask: (input: NewTaskInput) => Promise<boolean>;
  onToggleComplete: (task: DailyTask) => Promise<void>;
  onToggleArchive: (task: DailyTask) => Promise<void>;
  onUpdateTask: (taskId: string, input: UpdateTaskInput) => Promise<void>;
  onRestoreToDate: (task: DailyTask, jalaliDate: string, gregorianDate: string) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
}

type StatusFilter = 'all' | 'pending' | 'completed';

export function TodayView({
  tasks,
  loading,
  selectedJalaliDate,
  selectedGregorianDate,
  todayJalaliDate,
  todayGregorianDate,
  onSelectDate,
  onAddTask,
  onToggleComplete,
  onToggleArchive,
  onUpdateTask,
  onRestoreToDate,
  onDeleteTask,
}: TodayViewProps) {
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [category, setCategory] = useState<TaskCategory>('شخصی');
  const [priority, setPriority] = useState<TaskPriority>('متوسط');
  const [showOptions, setShowOptions] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('همه');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);
  const [expandedActionsId, setExpandedActionsId] = useState<string | null>(null);
  const [calendarSheetOpen, setCalendarSheetOpen] = useState(false);

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editCategory, setEditCategory] = useState<TaskCategory>('شخصی');
  const [editPriority, setEditPriority] = useState<TaskPriority>('متوسط');

  // Task count map for Jalali Calendar & Mobile Week Strip indicators
  const taskCountByJalaliDate = useMemo(() => {
    const map: Record<string, { total: number; completed: number }> = {};
    for (const t of tasks) {
      if (t.archived) continue;
      if (!map[t.jalaliDate]) map[t.jalaliDate] = { total: 0, completed: 0 };
      map[t.jalaliDate].total += 1;
      if (t.completed) map[t.jalaliDate].completed += 1;
    }
    return map;
  }, [tasks]);

  // 7-day Persian week strip around selected day for effortless mobile date switching
  const weekDays = useMemo(
    () => getJalaliWeekDays(selectedGregorianDate),
    [selectedGregorianDate]
  );

  // Active (non-archived) tasks for the selected Jalali day
  const dayTasks = useMemo(() => {
    return tasks.filter((t) => !t.archived && t.jalaliDate === selectedJalaliDate);
  }, [tasks, selectedJalaliDate]);

  const filteredTasks = useMemo(() => {
    return dayTasks.filter((t) => {
      if (statusFilter === 'pending' && t.completed) return false;
      if (statusFilter === 'completed' && !t.completed) return false;
      if (categoryFilter !== 'همه' && t.category !== categoryFilter) return false;
      return true;
    });
  }, [dayTasks, statusFilter, categoryFilter]);

  // Yesterday's incomplete tasks
  const yesterdayKeys = useMemo(
    () => shiftGregorianKey(todayGregorianDate, -1),
    [todayGregorianDate]
  );
  const yesterdayPendingTasks = useMemo(() => {
    if (selectedJalaliDate !== todayJalaliDate) return [];
    return tasks.filter(
      (t) => !t.archived && !t.completed && t.jalaliDate === yesterdayKeys.jalaliDate
    );
  }, [tasks, selectedJalaliDate, todayJalaliDate, yesterdayKeys.jalaliDate]);

  const totalCount = dayTasks.length;
  const completedCount = dayTasks.filter((t) => t.completed).length;
  const pendingCount = totalCount - completedCount;
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const isToday = selectedJalaliDate === todayJalaliDate;
  const relativeLabel = formatRelativeDayLabel(selectedGregorianDate, todayGregorianDate);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || submitting) return;
    setSubmitting(true);
    try {
      const ok = await onAddTask({
        title,
        notes,
        category,
        priority,
        jalaliDate: selectedJalaliDate,
        gregorianDate: selectedGregorianDate,
      });
      if (ok) {
        setTitle('');
        setNotes('');
        setShowOptions(false);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyTask = async (task: DailyTask) => {
    const text = task.notes ? `${task.title}\n${task.notes}` : task.title;
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedId(task.id);
      window.setTimeout(() => {
        setCopiedId((cur) => (cur === task.id ? null : cur));
      }, 1800);
    }
  };

  const handleCopyAllDayTasks = async () => {
    if (filteredTasks.length === 0) return;
    const header = `لیست کارهای ${formatJalaliLong(selectedGregorianDate)}`;
    const lines = filteredTasks.map((t) => `${t.completed ? '☑' : '☐'} ${t.title}`);
    const ok = await copyToClipboard(`${header}\n${lines.join('\n')}`);
    if (ok) {
      setCopiedAll(true);
      window.setTimeout(() => setCopiedAll(false), 1800);
    }
  };

  const startEdit = (task: DailyTask) => {
    setEditingId(task.id);
    setEditTitle(task.title);
    setEditNotes(task.notes);
    setEditCategory(task.category);
    setEditPriority(task.priority);
    setExpandedActionsId(null);
  };

  const saveEdit = async (task: DailyTask) => {
    if (!editTitle.trim()) return;
    await onUpdateTask(task.id, {
      title: editTitle,
      notes: editNotes,
      category: editCategory,
      priority: editPriority,
      jalaliDate: task.jalaliDate,
      gregorianDate: task.gregorianDate,
    });
    setEditingId(null);
  };

  const handleShiftDay = (delta: number) => {
    const shifted = shiftGregorianKey(selectedGregorianDate, delta);
    onSelectDate(shifted.jalaliDate, shifted.gregorianDate);
  };

  const handleCarryOverYesterday = async () => {
    for (const task of yesterdayPendingTasks) {
      await onRestoreToDate(task, todayJalaliDate, todayGregorianDate);
    }
  };

  const priorityTone = (p: TaskPriority) => {
    if (p === 'زیاد') return 'text-[#B84A4A] dark:text-[#E18787]';
    if (p === 'متوسط') return 'text-[#9F6B20] dark:text-[#D8A559]';
    return 'text-[#6A7E75] dark:text-[#869B92]';
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_316px] gap-4 lg:gap-6 items-start">
      {/* Primary Column: Date Switcher + Composer + Task List */}
      <div className="space-y-4 sm:space-y-5 min-w-0">
        {/* Date & Progress Header */}
        <section className="bg-white dark:bg-[#18201D] border border-[#E4EBE7] dark:border-[#26332E] rounded-2xl p-4 sm:p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs text-[#6A7E75] dark:text-[#869B92] mb-0.5">
                {relativeLabel} · تقویم هجری شمسی
              </div>
              <h1 className="text-lg sm:text-2xl font-semibold text-[#1C2924] dark:text-[#E7EFEA] tracking-tight truncate">
                {formatJalaliLong(selectedGregorianDate)}
              </h1>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => handleShiftDay(-1)}
                aria-label="روز قبل"
                className="w-10 h-10 flex items-center justify-center rounded-xl border border-[#E4EBE7] dark:border-[#26332E] text-[#52665E] dark:text-[#96AAA1] hover:bg-[#EDF2EF] dark:hover:bg-[#1E2824] transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setCalendarSheetOpen(true)}
                aria-label="انتخاب تاریخ از تقویم ماهانه"
                className="lg:hidden w-10 h-10 flex items-center justify-center rounded-xl border border-[#E4EBE7] dark:border-[#26332E] text-[#2D6A5B] dark:text-[#6EC2A9] hover:bg-[#E6F2EE] dark:hover:bg-[#1E2F2A] transition-colors"
              >
                <Calendar className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleShiftDay(1)}
                aria-label="روز بعد"
                className="w-10 h-10 flex items-center justify-center rounded-xl border border-[#E4EBE7] dark:border-[#26332E] text-[#52665E] dark:text-[#96AAA1] hover:bg-[#EDF2EF] dark:hover:bg-[#1E2824] transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>
          </div>

          {!isToday && (
            <div className="mt-2.5">
              <button
                type="button"
                onClick={() => onSelectDate(todayJalaliDate, todayGregorianDate)}
                className="min-h-[36px] px-3 rounded-xl bg-[#E6F2EE] dark:bg-[#1E2F2A] text-xs font-medium text-[#2D6A5B] dark:text-[#6EC2A9] transition-colors whitespace-nowrap"
              >
                بازگشت به امروز
              </button>
            </div>
          )}

          {/* Mobile 7-Day Jalali Quick Strip (Thumb-friendly date picker) */}
          <div className="lg:hidden mt-4 grid grid-cols-7 gap-1">
            {weekDays.map((day, idx) => {
              const isSelected = day.jalaliDate === selectedJalaliDate;
              const isDayToday = day.jalaliDate === todayJalaliDate;
              const dayNum = parseJalaliKey(day.jalaliDate).jd;
              const counts = taskCountByJalaliDate[day.jalaliDate];
              const hasTasks = counts && counts.total > 0;
              return (
                <button
                  key={day.jalaliDate}
                  type="button"
                  onClick={() => onSelectDate(day.jalaliDate, day.gregorianDate)}
                  className={`min-h-[52px] rounded-xl flex flex-col items-center justify-center gap-0.5 transition-colors ${
                    isSelected
                      ? 'bg-[#2D6A5B] dark:bg-[#3B8773] text-white'
                      : isDayToday
                        ? 'bg-[#E6F2EE] dark:bg-[#1E2F2A] text-[#2D6A5B] dark:text-[#6EC2A9]'
                        : 'bg-[#F6F8F7] dark:bg-[#131A17] text-[#52665E] dark:text-[#96AAA1]'
                  }`}
                >
                  <span className="text-[10px] opacity-80">{PERSIAN_WEEKDAYS_SHORT[idx]}</span>
                  <span className="text-xs font-semibold tabular-nums">
                    {toPersianDigits(dayNum)}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`w-1 h-1 rounded-full ${
                      !hasTasks
                        ? 'bg-transparent'
                        : isSelected
                          ? 'bg-white/85'
                          : 'bg-[#2D6A5B] dark:bg-[#56A891]'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          {/* Calm Progress Bar & Unboxed Stats */}
          <div className="mt-4 pt-3.5 border-t border-[#EDF2EF] dark:border-[#232F2A]">
            <div className="flex items-center justify-between gap-2 text-xs text-[#52665E] dark:text-[#96AAA1] mb-2">
              <div className="flex items-center gap-1.5 sm:gap-2 tabular-nums">
                <span>کل: {toPersianDigits(totalCount)}</span>
                <span aria-hidden="true">·</span>
                <span>انجام‌شده: {toPersianDigits(completedCount)}</span>
                <span aria-hidden="true">·</span>
                <span>مانده: {toPersianDigits(pendingCount)}</span>
              </div>
              <span className="font-semibold text-[#2D6A5B] dark:text-[#6EC2A9] tabular-nums whitespace-nowrap">
                {toPersianDigits(progressPct)}٪
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#EDF2EF] dark:bg-[#232F2A] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#2D6A5B] dark:bg-[#56A891] transition-transform duration-300 origin-right"
                style={{ transform: `scaleX(${progressPct / 100})` }}
              />
            </div>
          </div>
        </section>

        {/* Mobile Yesterday Carry-Over Prompt (kept visible right near top on mobile) */}
        {yesterdayPendingTasks.length > 0 && (
          <div className="lg:hidden bg-white dark:bg-[#18201D] border border-[#E4EBE7] dark:border-[#26332E] rounded-2xl p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#1C2924] dark:text-[#E7EFEA]">
                {toPersianDigits(yesterdayPendingTasks.length)} کار ناتمام از دیروز
              </div>
              <div className="text-[11px] text-[#6A7E75] dark:text-[#869B92] truncate">
                می‌توانید به لیست امروز منتقل کنید
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleCarryOverYesterday()}
              className="min-h-[40px] px-3 rounded-xl bg-[#EDF2EF] dark:bg-[#232F2A] text-xs font-medium text-[#1C2924] dark:text-[#E7EFEA] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>انتقال</span>
            </button>
          </div>
        )}

        {/* Quick Task Composer */}
        <section className="bg-white dark:bg-[#18201D] border border-[#E4EBE7] dark:border-[#26332E] rounded-2xl p-4 sm:p-5">
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onFocus={() => setShowOptions(true)}
                maxLength={VALIDATION_LIMITS.TITLE_MAX}
                placeholder={`کار جدیدی برای ${isToday ? 'امروز' : formatJalaliMedium(selectedJalaliDate)} بنویسید...`}
                className="flex-1 min-h-[46px] px-4 rounded-xl bg-[#F6F8F7] dark:bg-[#131A17] border border-[#E4EBE7] dark:border-[#26332E] text-sm text-[#1C2924] dark:text-[#E7EFEA] placeholder:text-[#7E9289] dark:placeholder:text-[#687C73] focus:border-[#2D6A5B] dark:focus:border-[#56A891] focus:outline-none transition-colors"
              />
              <button
                type="submit"
                disabled={!title.trim() || submitting}
                className="min-h-[46px] px-5 rounded-xl bg-[#2D6A5B] hover:bg-[#235548] dark:bg-[#3B8773] dark:hover:bg-[#317361] disabled:opacity-45 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>افزودن کار</span>
              </button>
            </div>

            {showOptions && (
              <div className="pt-2 space-y-3">
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  maxLength={VALIDATION_LIMITS.NOTES_MAX}
                  rows={2}
                  placeholder="توضیح یا یادداشت تکمیلی (اختیاری)..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F8F7] dark:bg-[#131A17] border border-[#E4EBE7] dark:border-[#26332E] text-sm text-[#1C2924] dark:text-[#E7EFEA] placeholder:text-[#7E9289] dark:placeholder:text-[#687C73] focus:border-[#2D6A5B] dark:focus:border-[#56A891] focus:outline-none resize-none"
                />

                <div className="space-y-3 sm:space-y-0 sm:flex sm:flex-wrap sm:items-center sm:justify-between gap-3">
                  <div className="space-y-1.5 sm:space-y-0 sm:flex sm:items-center sm:gap-2">
                    <label className="block text-xs text-[#6A7E75] dark:text-[#869B92]">
                      دسته‌بندی:
                    </label>
                    <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F6F8F7] dark:bg-[#131A17] overflow-x-auto no-scrollbar">
                      {TASK_CATEGORIES.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setCategory(cat)}
                          className={`min-h-[36px] px-3 text-xs rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                            category === cat
                              ? 'bg-white dark:bg-[#232F2A] text-[#1C2924] dark:text-[#E7EFEA] font-medium shadow-xs'
                              : 'text-[#6A7E75] dark:text-[#869B92]'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5 sm:space-y-0 sm:flex sm:items-center sm:gap-2">
                    <label className="block text-xs text-[#6A7E75] dark:text-[#869B92]">
                      اولویت:
                    </label>
                    <div className="grid grid-cols-3 sm:flex items-center gap-1 p-1 rounded-xl bg-[#F6F8F7] dark:bg-[#131A17]">
                      {TASK_PRIORITIES.map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setPriority(p)}
                          className={`min-h-[36px] px-3 text-xs rounded-lg transition-colors whitespace-nowrap ${
                            priority === p
                              ? 'bg-white dark:bg-[#232F2A] text-[#1C2924] dark:text-[#E7EFEA] font-medium shadow-xs'
                              : 'text-[#6A7E75] dark:text-[#869B92]'
                          }`}
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </form>
        </section>

        {/* Filter Toolbar + Task List */}
        <section className="bg-white dark:bg-[#18201D] border border-[#E4EBE7] dark:border-[#26332E] rounded-2xl overflow-hidden">
          <div className="p-3.5 sm:px-5 sm:py-3.5 border-b border-[#EDF2EF] dark:border-[#232F2A] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            {/* Segmented Status Filter — Full-width 3-column grid on mobile */}
            <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 rounded-xl bg-[#F6F8F7] dark:bg-[#131A17] w-full sm:w-auto">
              {(
                [
                  { id: 'all', label: 'همه' },
                  { id: 'pending', label: 'در انتظار' },
                  { id: 'completed', label: 'انجام‌شده' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`min-h-[36px] px-3 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    statusFilter === tab.id
                      ? 'bg-white dark:bg-[#232F2A] text-[#1C2924] dark:text-[#E7EFEA] shadow-xs'
                      : 'text-[#6A7E75] dark:text-[#869B92]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="فیلتر دسته‌بندی"
                className="min-h-[40px] px-3 rounded-xl bg-[#F6F8F7] dark:bg-[#131A17] border border-[#E4EBE7] dark:border-[#26332E] text-xs text-[#1C2924] dark:text-[#E7EFEA] focus:outline-none"
              >
                <option value="همه">همه دسته‌ها</option>
                {TASK_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleCopyAllDayTasks}
                disabled={filteredTasks.length === 0}
                className="min-h-[40px] px-3 rounded-xl border border-[#E4EBE7] dark:border-[#26332E] text-xs font-medium text-[#52665E] dark:text-[#96AAA1] hover:bg-[#EDF2EF] dark:hover:bg-[#1E2824] disabled:opacity-40 inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                {copiedAll ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#2D6A5B] dark:text-[#6EC2A9]" />
                    <span className="text-[#2D6A5B] dark:text-[#6EC2A9]">کپی شد</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>کپی کل لیست</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Task Rows */}
          {loading ? (
            <div className="divide-y divide-[#EDF2EF] dark:divide-[#232F2A]">
              {[1, 2, 3].map((i) => (
                <div key={i} className="px-4 sm:px-5 py-4 flex items-center gap-3 animate-pulse">
                  <div className="w-6 h-6 rounded-lg bg-[#EDF2EF] dark:bg-[#232F2A]" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-2/3 rounded bg-[#EDF2EF] dark:bg-[#232F2A]" />
                    <div className="h-3 w-1/3 rounded bg-[#EDF2EF] dark:bg-[#232F2A]" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredTasks.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-medium text-[#1C2924] dark:text-[#E7EFEA] mb-1">
                {dayTasks.length === 0
                  ? 'هنوز کاری برای این روز ثبت نشده است'
                  : 'موردی با فیلتر انتخابی یافت نشد'}
              </p>
              <p className="text-xs text-[#6A7E75] dark:text-[#869B92]">
                {dayTasks.length === 0
                  ? 'از کادر بالا اولین کار امروزتان را با آرامش اضافه کنید.'
                  : 'فیلتر وضعیت یا دسته‌بندی را تغییر دهید تا سایر کارها نمایش داده شوند.'}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#EDF2EF] dark:divide-[#232F2A]">
              {filteredTasks.map((task) => {
                const isEditing = editingId === task.id;
                const isCopied = copiedId === task.id;
                const isActionsOpen = expandedActionsId === task.id;

                if (isEditing) {
                  return (
                    <li key={task.id} className="p-4 sm:p-5 bg-[#FAFBFB] dark:bg-[#141C19] space-y-3">
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        maxLength={VALIDATION_LIMITS.TITLE_MAX}
                        className="w-full min-h-[44px] px-3.5 rounded-xl bg-white dark:bg-[#18201D] border border-[#DCE5E0] dark:border-[#2B3A34] text-sm text-[#1C2924] dark:text-[#E7EFEA] focus:outline-none focus:border-[#2D6A5B]"
                      />
                      <textarea
                        value={editNotes}
                        onChange={(e) => setEditNotes(e.target.value)}
                        maxLength={VALIDATION_LIMITS.NOTES_MAX}
                        rows={2}
                        placeholder="توضیحات اختیاری..."
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#18201D] border border-[#DCE5E0] dark:border-[#2B3A34] text-sm text-[#1C2924] dark:text-[#E7EFEA] focus:outline-none focus:border-[#2D6A5B] resize-none"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={editCategory}
                          onChange={(e) => setEditCategory(e.target.value as TaskCategory)}
                          className="min-h-[42px] px-3 rounded-xl bg-white dark:bg-[#18201D] border border-[#DCE5E0] dark:border-[#2B3A34] text-xs"
                        >
                          {TASK_CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                        <select
                          value={editPriority}
                          onChange={(e) => setEditPriority(e.target.value as TaskPriority)}
                          className="min-h-[42px] px-3 rounded-xl bg-white dark:bg-[#18201D] border border-[#DCE5E0] dark:border-[#2B3A34] text-xs"
                        >
                          {TASK_PRIORITIES.map((p) => (
                            <option key={p} value={p}>
                              اولویت {p}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="grid grid-cols-2 sm:flex sm:justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="min-h-[42px] px-4 rounded-xl border border-[#DCE5E0] dark:border-[#2B3A34] text-xs text-[#52665E] dark:text-[#96AAA1] inline-flex items-center justify-center gap-1.5"
                        >
                          <X className="w-4 h-4" />
                          <span>انصراف</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void saveEdit(task)}
                          className="min-h-[42px] px-5 rounded-xl bg-[#2D6A5B] hover:bg-[#235548] dark:bg-[#3B8773] text-white text-xs font-medium inline-flex items-center justify-center gap-1.5"
                        >
                          <Check className="w-4 h-4" />
                          <span>ذخیره تغییرات</span>
                        </button>
                      </div>
                    </li>
                  );
                }

                return (
                  <li
                    key={task.id}
                    className="px-3 sm:px-5 py-3 hover:bg-[#F9FBFA] dark:hover:bg-[#1B2420] transition-colors"
                  >
                    <div className="flex items-start gap-2 sm:gap-3.5">
                      {/* 44x44px Mobile Touch Target around Checkbox */}
                      <button
                        type="button"
                        onClick={() => void onToggleComplete(task)}
                        aria-label={
                          task.completed
                            ? 'تغییر وضعیت به انجام‌نشده'
                            : 'علامت‌گذاری به عنوان انجام‌شده'
                        }
                        aria-pressed={task.completed}
                        className="-mr-2 -mt-1.5 min-w-[44px] min-h-[44px] flex items-center justify-center shrink-0"
                      >
                        <span
                          className={`w-6 h-6 rounded-lg border flex items-center justify-center transition-colors ${
                            task.completed
                              ? 'bg-[#2D6A5B] dark:bg-[#3B8773] border-[#2D6A5B] dark:border-[#3B8773] text-white'
                              : 'border-[#C5D3CC] dark:border-[#374841] bg-transparent'
                          }`}
                        >
                          {task.completed && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                        </span>
                      </button>

                      {/* Task Text & Unboxed Metadata */}
                      <div className="flex-1 min-w-0 pt-0.5">
                        <p
                          className={`text-sm sm:text-[15px] leading-relaxed break-words transition-colors ${
                            task.completed
                              ? 'line-through text-[#7E9289] dark:text-[#6C8077]'
                              : 'text-[#1C2924] dark:text-[#E7EFEA] font-medium'
                          }`}
                        >
                          {task.title}
                        </p>
                        {task.notes && (
                          <p className="mt-1 text-xs text-[#6A7E75] dark:text-[#869B92] leading-relaxed break-words">
                            {task.notes}
                          </p>
                        )}
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#6A7E75] dark:text-[#869B92]">
                          <span>{task.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className={priorityTone(task.priority)}>اولویت {task.priority}</span>
                          {task.completed && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#2D6A5B] dark:text-[#6EC2A9]">انجام‌شده</span>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Always 1-tap Copy + Mobile Overflow Trigger / Desktop Inline Actions */}
                      <div className="flex items-center gap-1 shrink-0 -ml-1">
                        <button
                          type="button"
                          onClick={() => void handleCopyTask(task)}
                          title="کپی متن کار"
                          aria-label="کپی متن کار"
                          className={`min-h-[40px] min-w-[40px] px-2.5 rounded-xl text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                            isCopied
                              ? 'bg-[#E6F2EE] dark:bg-[#1E2F2A] text-[#2D6A5B] dark:text-[#6EC2A9]'
                              : 'text-[#52665E] dark:text-[#96AAA1] hover:bg-[#EDF2EF] dark:hover:bg-[#232F2A]'
                          }`}
                        >
                          {isCopied ? (
                            <>
                              <Check className="w-4 h-4" />
                              <span className="text-[11px] sm:text-xs">کپی شد</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-4 h-4" />
                              <span className="hidden sm:inline">کپی</span>
                            </>
                          )}
                        </button>

                        {/* Mobile More Trigger (prevents 4 buttons squeezing title on 360px screens) */}
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedActionsId((cur) => (cur === task.id ? null : task.id))
                          }
                          aria-label="گزینه‌های بیشتر کار"
                          aria-expanded={isActionsOpen}
                          className={`sm:hidden min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl transition-colors ${
                            isActionsOpen
                              ? 'bg-[#EDF2EF] dark:bg-[#232F2A] text-[#1C2924] dark:text-[#E7EFEA]'
                              : 'text-[#6A7E75] dark:text-[#869B92]'
                          }`}
                        >
                          <MoreHorizontal className="w-4 h-4" />
                        </button>

                        {/* Desktop Inline Secondary Actions */}
                        <div className="hidden sm:flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => startEdit(task)}
                            aria-label="ویرایش کار"
                            title="ویرایش"
                            className="w-9 h-9 flex items-center justify-center rounded-lg text-[#6A7E75] dark:text-[#869B92] hover:bg-[#EDF2EF] dark:hover:bg-[#232F2A] hover:text-[#1C2924] dark:hover:text-[#E7EFEA] transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void onToggleArchive(task)}
                            aria-label="انتقال به آرشیو"
                            title="انتقال به آرشیو"
                            className="w-9 h-9 flex items-center justify-center rounded-lg text-[#6A7E75] dark:text-[#869B92] hover:bg-[#EDF2EF] dark:hover:bg-[#232F2A] hover:text-[#1C2924] dark:hover:text-[#E7EFEA] transition-colors"
                          >
                            <Archive className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void onDeleteTask(task.id)}
                            aria-label="حذف کار"
                            title="حذف"
                            className="w-9 h-9 flex items-center justify-center rounded-lg text-[#6A7E75] dark:text-[#869B92] hover:bg-[#F9EAEA] dark:hover:bg-[#312020] hover:text-[#B84A4A] dark:hover:text-[#E18787] transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Expandable Mobile Action Bar (Clean, full-width 3-column tap buttons) */}
                    {isActionsOpen && (
                      <div className="sm:hidden mt-3 pt-2.5 border-t border-[#EDF2EF] dark:border-[#232F2A] grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => startEdit(task)}
                          className="min-h-[40px] rounded-xl bg-[#F6F8F7] dark:bg-[#131A17] text-xs font-medium text-[#1C2924] dark:text-[#E7EFEA] inline-flex items-center justify-center gap-1.5"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>ویرایش</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setExpandedActionsId(null);
                            void onToggleArchive(task);
                          }}
                          className="min-h-[40px] rounded-xl bg-[#F6F8F7] dark:bg-[#131A17] text-xs font-medium text-[#1C2924] dark:text-[#E7EFEA] inline-flex items-center justify-center gap-1.5"
                        >
                          <Archive className="w-3.5 h-3.5" />
                          <span>بایگانی</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setExpandedActionsId(null);
                            void onDeleteTask(task.id);
                          }}
                          className="min-h-[40px] rounded-xl bg-[#F9EAEA] dark:bg-[#2F1E1E] text-xs font-medium text-[#B84A4A] dark:text-[#E18787] inline-flex items-center justify-center gap-1.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>حذف</span>
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Desktop Side Column: Jalali Calendar + Carry-Over Helper */}
      <aside className="hidden lg:block space-y-5">
        <JalaliCalendar
          selectedJalaliDate={selectedJalaliDate}
          todayJalaliDate={todayJalaliDate}
          taskCountByJalaliDate={taskCountByJalaliDate}
          onSelectDate={onSelectDate}
        />

        {yesterdayPendingTasks.length > 0 && (
          <div className="bg-white dark:bg-[#18201D] border border-[#E4EBE7] dark:border-[#26332E] rounded-2xl p-4 space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-[#1C2924] dark:text-[#E7EFEA]">
                کارهای ناتمام دیروز
              </h3>
              <p className="mt-1 text-xs text-[#6A7E75] dark:text-[#869B92] leading-relaxed">
                {toPersianDigits(yesterdayPendingTasks.length)} کار از دیروز (
                {formatJalaliMedium(yesterdayKeys.jalaliDate)}) هنوز انجام نشده است.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleCarryOverYesterday()}
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#EDF2EF] dark:bg-[#232F2A] hover:bg-[#E1EAE5] dark:hover:bg-[#2B3933] text-[#1C2924] dark:text-[#E7EFEA] text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>انتقال به لیست امروز</span>
            </button>
          </div>
        )}
      </aside>

      {/* Mobile Monthly Solar Hijri Calendar Bottom Sheet */}
      {calendarSheetOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end">
          <button
            type="button"
            aria-label="بستن تقویم"
            onClick={() => setCalendarSheetOpen(false)}
            className="flex-1 bg-black/45 backdrop-blur-[2px]"
          />
          <div className="bg-[#F6F8F7] dark:bg-[#111715] rounded-t-3xl border-t border-[#E4EBE7] dark:border-[#26332E] p-4 pb-6 pb-safe space-y-3 shadow-2xl">
            <div className="w-10 h-1.5 rounded-full bg-[#D7E0DC] dark:bg-[#2F3E38] mx-auto" />
            <div className="flex items-center justify-between px-1">
              <h2 className="text-sm font-semibold text-[#1C2924] dark:text-[#E7EFEA]">
                انتخاب تاریخ هجری شمسی
              </h2>
              <button
                type="button"
                onClick={() => setCalendarSheetOpen(false)}
                aria-label="بستن تقویم"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#6A7E75]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <JalaliCalendar
              selectedJalaliDate={selectedJalaliDate}
              todayJalaliDate={todayJalaliDate}
              taskCountByJalaliDate={taskCountByJalaliDate}
              onSelectDate={(jDate, gDate) => {
                onSelectDate(jDate, gDate);
                setCalendarSheetOpen(false);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
