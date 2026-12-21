export type TaskCategory = 'شخصی' | 'کاری' | 'مطالعه' | 'سلامت' | 'خرید';
export type TaskPriority = 'کم' | 'متوسط' | 'زیاد';

export type WidgetType = 'tasks' | 'progress' | 'compact';
export type WidgetSize = 'sm' | 'md' | 'lg';
export type WidgetTheme = 'auto' | 'light' | 'dark' | 'glass';
export type WidgetAccent = 'sage' | 'ocean' | 'slate' | 'ochre';

export type AppView = 'today' | 'archive' | 'reports' | 'widgets';
export type ReportPeriod = 'daily' | 'weekly' | 'monthly' | 'yearly';

export const TASK_CATEGORIES: readonly TaskCategory[] = [
  'شخصی',
  'کاری',
  'مطالعه',
  'سلامت',
  'خرید',
] as const;

export const TASK_PRIORITIES: readonly TaskPriority[] = [
  'کم',
  'متوسط',
  'زیاد',
] as const;

// Synchronized verbatim with firebase-blueprint.json & firestore.rules
export const VALIDATION_LIMITS = {
  TITLE_MIN: 1,
  TITLE_MAX: 200,
  NOTES_MAX: 600,
  DISPLAY_NAME_MAX: 100,
  WIDGET_NAME_MIN: 1,
  WIDGET_NAME_MAX: 80,
  WIDGET_MAX_TASKS_MIN: 1,
  WIDGET_MAX_TASKS_MAX: 15,
  JALALI_DATE_REGEX: /^1[34][0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/,
  GREGORIAN_DATE_REGEX: /^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/,
} as const;

export interface DailyTask {
  id: string;
  ownerId: string;
  title: string;
  notes: string;
  category: TaskCategory;
  priority: TaskPriority;
  jalaliDate: string; // YYYY-MM-DD (ASCII digits, e.g. 1405-09-29)
  gregorianDate: string; // YYYY-MM-DD (e.g. 2026-12-20)
  completed: boolean;
  archived: boolean;
  completedAt: string; // ISO string or ""
  createdAtMs: number;
  updatedAtMs: number;
}

export interface WidgetConfig {
  id: string;
  ownerId: string;
  name: string;
  widgetType: WidgetType;
  size: WidgetSize;
  theme: WidgetTheme;
  accent: WidgetAccent;
  maxTasks: number;
  showDate: boolean;
  showProgress: boolean;
  showCopyButton: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface NewTaskInput {
  title: string;
  notes: string;
  category: TaskCategory;
  priority: TaskPriority;
  jalaliDate: string;
  gregorianDate: string;
}

export interface UpdateTaskInput {
  title: string;
  notes: string;
  category: TaskCategory;
  priority: TaskPriority;
  jalaliDate: string;
  gregorianDate: string;
}
