import { useMemo, useState } from 'react';
import {
  ArchiveRestore,
  CalendarPlus,
  Check,
  Copy,
  Search,
  Trash2,
} from 'lucide-react';
import { type DailyTask, TASK_CATEGORIES } from '../types';
import {
  formatJalaliLong,
  formatJalaliMonthYear,
  parseJalaliKey,
  toPersianDigits,
} from '../utils/jalali';
import { copyToClipboard } from '../utils/clipboard';

interface ArchiveViewProps {
  tasks: DailyTask[];
  todayJalaliDate: string;
  todayGregorianDate: string;
  onToggleArchive: (task: DailyTask) => Promise<void>;
  onRestoreToDate: (task: DailyTask, jalaliDate: string, gregorianDate: string) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
}

type ArchiveScope = 'all' | 'archived' | 'past' | 'completed';

export function ArchiveView({
  tasks,
  todayJalaliDate,
  todayGregorianDate,
  onToggleArchive,
  onRestoreToDate,
  onDeleteTask,
}: ArchiveViewProps) {
  const [scope, setScope] = useState<ArchiveScope>('all');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('همه');
  const [monthFilter, setMonthFilter] = useState('همه');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedArchive, setCopiedArchive] = useState(false);

  // Available Jalali YYYY-MM options derived from existing tasks
  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    for (const t of tasks) {
      if (t.jalaliDate.length >= 7) {
        set.add(t.jalaliDate.slice(0, 7));
      }
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      const isPast = t.gregorianDate < todayGregorianDate;
      if (scope === 'archived' && !t.archived) return false;
      if (scope === 'past' && !isPast) return false;
      if (scope === 'completed' && !t.completed) return false;
      if (scope === 'all' && !t.archived && !isPast && !t.completed) return false;

      if (categoryFilter !== 'همه' && t.category !== categoryFilter) return false;
      if (monthFilter !== 'همه' && !t.jalaliDate.startsWith(monthFilter)) return false;

      if (q) {
        const matchTitle = t.title.toLowerCase().includes(q);
        const matchNotes = t.notes.toLowerCase().includes(q);
        if (!matchTitle && !matchNotes) return false;
      }
      return true;
    });
  }, [tasks, scope, search, categoryFilter, monthFilter, todayGregorianDate]);

  // Group chronologically (newest day first)
  const groupedByDate = useMemo(() => {
    const map = new Map<string, { gregorianDate: string; jalaliDate: string; items: DailyTask[] }>();
    for (const task of filteredTasks) {
      const existing = map.get(task.gregorianDate);
      if (existing) {
        existing.items.push(task);
      } else {
        map.set(task.gregorianDate, {
          gregorianDate: task.gregorianDate,
          jalaliDate: task.jalaliDate,
          items: [task],
        });
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      b.gregorianDate.localeCompare(a.gregorianDate)
    );
  }, [filteredTasks]);

  const handleCopyTask = async (task: DailyTask) => {
    const text = task.notes ? `${task.title}\n${task.notes}` : task.title;
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedId(task.id);
      window.setTimeout(() => setCopiedId((cur) => (cur === task.id ? null : cur)), 1800);
    }
  };

  const handleCopyArchiveSummary = async () => {
    if (groupedByDate.length === 0) return;
    const sections = groupedByDate.map((group) => {
      const header = formatJalaliLong(group.gregorianDate);
      const lines = group.items.map((t) => `${t.completed ? '☑' : '☐'} ${t.title}`);
      return `${header}\n${lines.join('\n')}`;
    });
    const ok = await copyToClipboard(sections.join('\n\n'));
    if (ok) {
      setCopiedArchive(true);
      window.setTimeout(() => setCopiedArchive(false), 1800);
    }
  };

  const totalCompletedInView = filteredTasks.filter((t) => t.completed).length;

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <section className="bg-white dark:bg-[#18201D] border border-[#E4EBE7] dark:border-[#26332E] rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-semibold text-[#1C2924] dark:text-[#E7EFEA]">
              آرشیو و سوابق کارها
            </h1>
            <p className="mt-1 text-xs text-[#6A7E75] dark:text-[#869B92] tabular-nums">
              {toPersianDigits(filteredTasks.length)} مورد در نمایش فعلی ·{' '}
              {toPersianDigits(totalCompletedInView)} کار انجام‌شده
            </p>
          </div>

          {filteredTasks.length > 0 && (
            <button
              type="button"
              onClick={() => void handleCopyArchiveSummary()}
              className="w-full sm:w-auto min-h-[42px] px-4 rounded-xl border border-[#E4EBE7] dark:border-[#26332E] text-xs font-medium text-[#52665E] dark:text-[#96AAA1] hover:bg-[#EDF2EF] dark:hover:bg-[#1E2824] inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              {copiedArchive ? (
                <>
                  <Check className="w-4 h-4 text-[#2D6A5B] dark:text-[#6EC2A9]" />
                  <span className="text-[#2D6A5B] dark:text-[#6EC2A9]">آرشیو کپی شد</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>کپی کل سوابق فیلترشده</span>
                </>
              )}
            </button>
          )}
        </div>

        {/* Scope tabs + Search + Filters */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-3 border-t border-[#EDF2EF] dark:border-[#232F2A]">
          <div className="grid grid-cols-4 sm:inline-flex items-center gap-1 p-1 rounded-xl bg-[#F6F8F7] dark:bg-[#131A17] w-full sm:w-auto">
            {(
              [
                { id: 'all', label: 'همه' },
                { id: 'past', label: 'گذشته' },
                { id: 'archived', label: 'بایگانی' },
                { id: 'completed', label: 'تکمیل' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setScope(tab.id)}
                className={`min-h-[38px] px-2 sm:px-3 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  scope === tab.id
                    ? 'bg-white dark:bg-[#232F2A] text-[#1C2924] dark:text-[#E7EFEA] shadow-xs'
                    : 'text-[#6A7E75] dark:text-[#869B92] hover:text-[#1C2924] dark:hover:text-[#E7EFEA]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full lg:w-auto">
            <div className="relative w-full sm:w-56">
              <Search className="w-4 h-4 text-[#7E9289] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="جستجو در عنوان یا یادداشت..."
                className="w-full min-h-[42px] pr-9 pl-3 rounded-xl bg-[#F6F8F7] dark:bg-[#131A17] border border-[#E4EBE7] dark:border-[#26332E] text-xs text-[#1C2924] dark:text-[#E7EFEA] placeholder:text-[#7E9289] focus:outline-none focus:border-[#2D6A5B]"
              />
            </div>

            <div className="grid grid-cols-2 sm:flex items-center gap-2">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="فیلتر دسته در آرشیو"
                className="min-h-[42px] px-3 rounded-xl bg-[#F6F8F7] dark:bg-[#131A17] border border-[#E4EBE7] dark:border-[#26332E] text-xs text-[#1C2924] dark:text-[#E7EFEA] focus:outline-none"
              >
                <option value="همه">همه دسته‌ها</option>
                {TASK_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
                aria-label="فیلتر ماه شمسی"
                className="min-h-[42px] px-3 rounded-xl bg-[#F6F8F7] dark:bg-[#131A17] border border-[#E4EBE7] dark:border-[#26332E] text-xs text-[#1C2924] dark:text-[#E7EFEA] focus:outline-none"
              >
                <option value="همه">همه ماه‌ها</option>
                {availableMonths.map((ym) => {
                  const { jy, jm } = parseJalaliKey(`${ym}-01`);
                  return (
                    <option key={ym} value={ym}>
                      {formatJalaliMonthYear(jy, jm)}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>
        </div>
      </section>

      {/* Grouped Archive List */}
      {groupedByDate.length === 0 ? (
        <div className="bg-white dark:bg-[#18201D] border border-[#E4EBE7] dark:border-[#26332E] rounded-2xl p-12 text-center">
          <p className="text-sm font-medium text-[#1C2924] dark:text-[#E7EFEA] mb-1">
            سابقه‌ای با این شرایط پیدا نشد
          </p>
          <p className="text-xs text-[#6A7E75] dark:text-[#869B92]">
            کارهای روزهای گذشته، کارهای انجام‌شده و مواردی که بایگانی می‌کنید به‌صورت خودکار در این بخش نگهداری می‌شوند.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedByDate.map((group) => {
            const doneCount = group.items.filter((i) => i.completed).length;
            return (
              <section
                key={group.gregorianDate}
                className="bg-white dark:bg-[#18201D] border border-[#E4EBE7] dark:border-[#26332E] rounded-2xl overflow-hidden"
              >
                <div className="px-5 py-3 bg-[#FAFBFB] dark:bg-[#141C19] border-b border-[#EDF2EF] dark:border-[#232F2A] flex items-center justify-between gap-3">
                  <h2 className="text-sm font-semibold text-[#1C2924] dark:text-[#E7EFEA]">
                    {formatJalaliLong(group.gregorianDate)}
                  </h2>
                  <span className="text-xs text-[#6A7E75] dark:text-[#869B92] tabular-nums">
                    {toPersianDigits(doneCount)} از {toPersianDigits(group.items.length)} انجام‌شده
                  </span>
                </div>

                <ul className="divide-y divide-[#EDF2EF] dark:divide-[#232F2A]">
                  {group.items.map((task) => {
                    const isCopied = copiedId === task.id;
                    return (
                      <li
                        key={task.id}
                        className="px-5 py-3.5 hover:bg-[#F9FBFA] dark:hover:bg-[#1B2420] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-sm break-words ${
                              task.completed
                                ? 'text-[#52665E] dark:text-[#96AAA1]'
                                : 'text-[#1C2924] dark:text-[#E7EFEA] font-medium'
                            }`}
                          >
                            {task.title}
                          </p>
                          {task.notes && (
                            <p className="mt-0.5 text-xs text-[#6A7E75] dark:text-[#869B92] break-words">
                              {task.notes}
                            </p>
                          )}
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#6A7E75] dark:text-[#869B92]">
                            <span>{task.category}</span>
                            <span aria-hidden="true">·</span>
                            <span>اولویت {task.priority}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                task.completed
                                  ? 'text-[#2D6A5B] dark:text-[#6EC2A9]'
                                  : 'text-[#9F6B20] dark:text-[#D8A559]'
                              }
                            >
                              {task.completed ? 'انجام‌شده' : 'انجام‌نشده'}
                            </span>
                            {task.archived && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>بایگانی‌شده</span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0 pt-1 sm:pt-0">
                          <button
                            type="button"
                            onClick={() => void handleCopyTask(task)}
                            className={`flex-1 sm:flex-initial min-h-[38px] px-3 rounded-xl text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                              isCopied
                                ? 'bg-[#E6F2EE] dark:bg-[#1E2F2A] text-[#2D6A5B] dark:text-[#6EC2A9]'
                                : 'bg-[#F6F8F7] sm:bg-transparent dark:bg-[#131A17] sm:dark:bg-transparent text-[#52665E] dark:text-[#96AAA1] hover:bg-[#EDF2EF] dark:hover:bg-[#232F2A]'
                            }`}
                          >
                            {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{isCopied ? 'کپی شد' : 'کپی'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              void onRestoreToDate(task, todayJalaliDate, todayGregorianDate)
                            }
                            title="انتقال مجدد به امروز"
                            className="flex-1 sm:flex-initial min-h-[38px] px-3 rounded-xl text-xs font-medium text-[#2D6A5B] dark:text-[#6EC2A9] bg-[#E6F2EE]/70 sm:bg-transparent dark:bg-[#1E2F2A]/70 sm:dark:bg-transparent hover:bg-[#E6F2EE] dark:hover:bg-[#1E2F2A] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                          >
                            <CalendarPlus className="w-3.5 h-3.5" />
                            <span>به امروز</span>
                          </button>

                          {task.archived && (
                            <button
                              type="button"
                              onClick={() => void onToggleArchive(task)}
                              title="خروج از بایگانی"
                              aria-label="خروج از بایگانی"
                              className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl bg-[#F6F8F7] sm:bg-transparent dark:bg-[#131A17] sm:dark:bg-transparent text-[#6A7E75] dark:text-[#869B92] hover:bg-[#EDF2EF] dark:hover:bg-[#232F2A] transition-colors"
                            >
                              <ArchiveRestore className="w-4 h-4" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => void onDeleteTask(task.id)}
                            aria-label="حذف همیشگی"
                            title="حذف همیشگی"
                            className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl bg-[#F9EAEA]/70 sm:bg-transparent dark:bg-[#2F1E1E]/70 sm:dark:bg-transparent text-[#B84A4A] sm:text-[#6A7E75] dark:text-[#E18787] sm:dark:text-[#869B92] hover:bg-[#F9EAEA] dark:hover:bg-[#312020] hover:text-[#B84A4A] dark:hover:text-[#E18787] transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
