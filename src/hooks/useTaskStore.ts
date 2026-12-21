import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isFirebaseConfigured,
  OperationType,
} from '../firebase';
import {
  type DailyTask,
  type NewTaskInput,
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  type TaskCategory,
  type TaskPriority,
  type UpdateTaskInput,
  VALIDATION_LIMITS,
  type WidgetConfig,
} from '../types';
import { getTodayKeys, shiftGregorianKey } from '../utils/jalali';

const LOCAL_TASKS_KEY = 'aramkar_local_tasks_v1';
const LOCAL_WIDGETS_KEY = 'aramkar_local_widgets_v1';
const LOCAL_SEEDED_KEY = 'aramkar_local_seeded_v1';
const THEME_KEY = 'aramkar_theme';

function sanitizeCategory(cat: string): TaskCategory {
  return (TASK_CATEGORIES as readonly string[]).includes(cat) ? (cat as TaskCategory) : 'شخصی';
}

function sanitizePriority(p: string): TaskPriority {
  return (TASK_PRIORITIES as readonly string[]).includes(p) ? (p as TaskPriority) : 'متوسط';
}

function sanitizeTitle(title: string): string {
  return title.trim().slice(0, VALIDATION_LIMITS.TITLE_MAX);
}

function sanitizeNotes(notes: string): string {
  return notes.trim().slice(0, VALIDATION_LIMITS.NOTES_MAX);
}

function timestampToMs(ts: unknown): number {
  if (ts instanceof Timestamp) return ts.toMillis();
  if (typeof ts === 'number') return ts;
  return Date.now();
}

function buildStarterLocalTasks(): DailyTask[] {
  const today = getTodayKeys();
  const y1 = shiftGregorianKey(today.gregorianDate, -1);
  const y2 = shiftGregorianKey(today.gregorianDate, -2);
  const y4 = shiftGregorianKey(today.gregorianDate, -4);
  const now = Date.now();

  return [
    {
      id: 'local_seed_1',
      ownerId: 'local',
      title: 'مرور برنامه روزانه و اولویت‌بندی سه کار اصلی',
      notes: 'شروع آرام روز با ۱۵ دقیقه برنامه‌ریزی بدون حواس‌پرتی',
      category: 'کاری',
      priority: 'زیاد',
      jalaliDate: today.jalaliDate,
      gregorianDate: today.gregorianDate,
      completed: true,
      archived: false,
      completedAt: new Date(now - 3_600_000).toISOString(),
      createdAtMs: now - 7_200_000,
      updatedAtMs: now - 3_600_000,
    },
    {
      id: 'local_seed_2',
      ownerId: 'local',
      title: 'پاسخ به پیام‌های مهم کاری و هماهنگی جلسه فردا',
      notes: 'ارسال خلاصه صورت‌جلسه و زمان پیشنهادی',
      category: 'کاری',
      priority: 'متوسط',
      jalaliDate: today.jalaliDate,
      gregorianDate: today.gregorianDate,
      completed: false,
      archived: false,
      completedAt: '',
      createdAtMs: now - 5_400_000,
      updatedAtMs: now - 5_400_000,
    },
    {
      id: 'local_seed_3',
      ownerId: 'local',
      title: '۳۰ دقیقه پیاده‌روی عصرگاهی در هوای آزاد',
      notes: '',
      category: 'سلامت',
      priority: 'متوسط',
      jalaliDate: today.jalaliDate,
      gregorianDate: today.gregorianDate,
      completed: false,
      archived: false,
      completedAt: '',
      createdAtMs: now - 4_200_000,
      updatedAtMs: now - 4_200_000,
    },
    {
      id: 'local_seed_4',
      ownerId: 'local',
      title: 'مطالعه ۲۰ صفحه از کتاب در حال خواندن',
      notes: 'یادداشت‌برداری کوتاه از نکات کلیدی فصل جدید',
      category: 'مطالعه',
      priority: 'کم',
      jalaliDate: y1.jalaliDate,
      gregorianDate: y1.gregorianDate,
      completed: true,
      archived: false,
      completedAt: new Date(now - 86_400_000).toISOString(),
      createdAtMs: now - 90_000_000,
      updatedAtMs: now - 86_400_000,
    },
    {
      id: 'local_seed_5',
      ownerId: 'local',
      title: 'خرید میوه و اقلام تازه هفته',
      notes: 'سیب، سبزی تازه، نان سبوس‌دار و چای سبز',
      category: 'خرید',
      priority: 'متوسط',
      jalaliDate: y2.jalaliDate,
      gregorianDate: y2.gregorianDate,
      completed: true,
      archived: true,
      completedAt: new Date(now - 172_800_000).toISOString(),
      createdAtMs: now - 180_000_000,
      updatedAtMs: now - 172_800_000,
    },
    {
      id: 'local_seed_6',
      ownerId: 'local',
      title: 'مرتب‌سازی فایل‌ها و پشتیبان‌گیری هفتگی',
      notes: '',
      category: 'شخصی',
      priority: 'کم',
      jalaliDate: y4.jalaliDate,
      gregorianDate: y4.gregorianDate,
      completed: true,
      archived: true,
      completedAt: new Date(now - 345_600_000).toISOString(),
      createdAtMs: now - 350_000_000,
      updatedAtMs: now - 345_600_000,
    },
  ];
}

function readLocalTasks(): DailyTask[] {
  try {
    const raw = localStorage.getItem(LOCAL_TASKS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as DailyTask[];
    }
    if (!localStorage.getItem(LOCAL_SEEDED_KEY)) {
      const starter = buildStarterLocalTasks();
      localStorage.setItem(LOCAL_TASKS_KEY, JSON.stringify(starter));
      localStorage.setItem(LOCAL_SEEDED_KEY, '1');
      return starter;
    }
  } catch {
    // Ignore storage errors
  }
  return [];
}

function saveLocalTasks(tasks: DailyTask[]) {
  try {
    localStorage.setItem(LOCAL_TASKS_KEY, JSON.stringify(tasks));
  } catch {
    // Ignore storage errors
  }
}

function readLocalWidgets(): WidgetConfig[] {
  try {
    const raw = localStorage.getItem(LOCAL_WIDGETS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as WidgetConfig[];
    }
  } catch {
    // Ignore storage errors
  }
  return [];
}

function saveLocalWidgets(widgets: WidgetConfig[]) {
  try {
    localStorage.setItem(LOCAL_WIDGETS_KEY, JSON.stringify(widgets));
  } catch {
    // Ignore storage errors
  }
}

export function useTaskStore() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [userDocReady, setUserDocReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [theme, setThemeState] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
      if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        return 'dark';
      }
    } catch {
      // Ignore
    }
    return 'light';
  });

  const [tasks, setTasks] = useState<DailyTask[]>(() => readLocalTasks());
  const [widgets, setWidgets] = useState<WidgetConfig[]>(() => readLocalWidgets());
  const [loadingData, setLoadingData] = useState(false);
  const [localTasksCountForImport, setLocalTasksCountForImport] = useState(0);
  const themeRef = useRef(theme);
  themeRef.current = theme;

  // Sync HTML class & localStorage whenever theme changes
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Ignore
    }
  }, [theme]);

  // Listen to Firebase Auth state
  useEffect(() => {
    if (!auth || !db) {
      setAuthReady(true);
      setUserDocReady(false);
      return;
    }

    const firestore = db;
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (!nextUser) {
        setUserDocReady(false);
        setTasks(readLocalTasks());
        setWidgets(readLocalWidgets());
        setLocalTasksCountForImport(0);
        return;
      }

      // Ensure parent /users/{uid} document exists before accessing subcollections
      const userPath = `users/${nextUser.uid}`;
      try {
        const userRef = doc(firestore, 'users', nextUser.uid);
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          await setDoc(userRef, {
            ownerId: nextUser.uid,
            displayName: (nextUser.displayName || '').slice(0, VALIDATION_LIMITS.DISPLAY_NAME_MAX),
            theme: themeRef.current,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          const data = snap.data();
          if (data?.theme === 'dark' || data?.theme === 'light') {
            setThemeState(data.theme);
          }
        }
        setUserDocReady(true);

        // Check if there are local tasks available to import
        const existingLocal = readLocalTasks();
        setLocalTasksCountForImport(existingLocal.length);
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, userPath);
      }
    });

    return unsubscribe;
  }, []);

  // Subscribe to Firestore tasks & widgets once authenticated and parent user doc exists
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid || !userDocReady || !db) return;
    const firestore = db;

    setLoadingData(true);
    const tasksPath = `users/${uid}/tasks`;
    const widgetsPath = `users/${uid}/widgets`;

    const tasksQuery = query(
      collection(firestore, 'users', uid, 'tasks'),
      where('ownerId', '==', uid),
      limit(500)
    );

    const widgetsQuery = query(
      collection(firestore, 'users', uid, 'widgets'),
      where('ownerId', '==', uid),
      limit(30)
    );

    const unsubTasks = onSnapshot(
      tasksQuery,
      (snapshot) => {
        const items: DailyTask[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId || uid),
            title: String(data.title || ''),
            notes: String(data.notes || ''),
            category: sanitizeCategory(String(data.category || 'شخصی')),
            priority: sanitizePriority(String(data.priority || 'متوسط')),
            jalaliDate: String(data.jalaliDate || ''),
            gregorianDate: String(data.gregorianDate || ''),
            completed: Boolean(data.completed),
            archived: Boolean(data.archived),
            completedAt: String(data.completedAt || ''),
            createdAtMs: timestampToMs(data.createdAt),
            updatedAtMs: timestampToMs(data.updatedAt),
          };
        });
        items.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setTasks(items);
        setLoadingData(false);
      },
      (error) => {
        setLoadingData(false);
        handleFirestoreError(error, OperationType.LIST, tasksPath);
      }
    );

    const unsubWidgets = onSnapshot(
      widgetsQuery,
      (snapshot) => {
        const items: WidgetConfig[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId || uid),
            name: String(data.name || 'ویجت من'),
            widgetType: (data.widgetType || 'tasks') as WidgetConfig['widgetType'],
            size: (data.size || 'md') as WidgetConfig['size'],
            theme: (data.theme || 'auto') as WidgetConfig['theme'],
            accent: (data.accent || 'sage') as WidgetConfig['accent'],
            maxTasks: Number(data.maxTasks || 5),
            showDate: Boolean(data.showDate),
            showProgress: Boolean(data.showProgress),
            showCopyButton: Boolean(data.showCopyButton),
            createdAtMs: timestampToMs(data.createdAt),
            updatedAtMs: timestampToMs(data.updatedAt),
          };
        });
        items.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setWidgets(items);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, widgetsPath);
      }
    );

    return () => {
      unsubTasks();
      unsubWidgets();
    };
  }, [authReady, uid, userDocReady]);

  const setTheme = useCallback(
    async (nextTheme: 'light' | 'dark') => {
      setThemeState(nextTheme);
      if (uid && userDocReady && db) {
        const path = `users/${uid}`;
        try {
          await updateDoc(doc(db, 'users', uid), {
            theme: nextTheme,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, path);
        }
      }
    },
    [uid, userDocReady]
  );

  const toggleTheme = useCallback(() => {
    void setTheme(theme === 'dark' ? 'light' : 'dark');
  }, [theme, setTheme]);

  const signInWithGoogle = useCallback(async () => {
    if (!auth) return;
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const msg = error instanceof Error ? error.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError('ورود با حساب گوگل انجام نشد. لطفاً دوباره تلاش کنید.');
      }
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    if (!auth) return;
    setAuthBusy(true);
    try {
      await signOut(auth);
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const addTask = useCallback(
    async (input: NewTaskInput): Promise<boolean> => {
      const title = sanitizeTitle(input.title);
      if (!title) return false;
      const notes = sanitizeNotes(input.notes);
      const category = sanitizeCategory(input.category);
      const priority = sanitizePriority(input.priority);

      if (
        !VALIDATION_LIMITS.JALALI_DATE_REGEX.test(input.jalaliDate) ||
        !VALIDATION_LIMITS.GREGORIAN_DATE_REGEX.test(input.gregorianDate)
      ) {
        return false;
      }

      if (uid && userDocReady && db) {
        const path = `users/${uid}/tasks`;
        try {
          await addDoc(collection(db, 'users', uid, 'tasks'), {
            ownerId: uid,
            title,
            notes,
            category,
            priority,
            jalaliDate: input.jalaliDate,
            gregorianDate: input.gregorianDate,
            completed: false,
            archived: false,
            completedAt: '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          return true;
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, path);
        }
      } else {
        const now = Date.now();
        const newTask: DailyTask = {
          id: `local_${now}_${Math.random().toString(36).slice(2, 8)}`,
          ownerId: 'local',
          title,
          notes,
          category,
          priority,
          jalaliDate: input.jalaliDate,
          gregorianDate: input.gregorianDate,
          completed: false,
          archived: false,
          completedAt: '',
          createdAtMs: now,
          updatedAtMs: now,
        };
        setTasks((prev) => {
          const next = [newTask, ...prev];
          saveLocalTasks(next);
          return next;
        });
        return true;
      }
    },
    [uid, userDocReady]
  );

  const toggleTaskComplete = useCallback(
    async (task: DailyTask) => {
      const nextCompleted = !task.completed;
      const nextCompletedAt = nextCompleted ? new Date().toISOString() : '';

      if (uid && userDocReady && db) {
        const path = `users/${uid}/tasks/${task.id}`;
        try {
          await updateDoc(doc(db, 'users', uid, 'tasks', task.id), {
            completed: nextCompleted,
            completedAt: nextCompletedAt,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, path);
        }
      } else {
        const now = Date.now();
        setTasks((prev) => {
          const next = prev.map((t) =>
            t.id === task.id
              ? { ...t, completed: nextCompleted, completedAt: nextCompletedAt, updatedAtMs: now }
              : t
          );
          saveLocalTasks(next);
          return next;
        });
      }
    },
    [uid, userDocReady]
  );

  const toggleTaskArchive = useCallback(
    async (task: DailyTask) => {
      const nextArchived = !task.archived;
      if (uid && userDocReady && db) {
        const path = `users/${uid}/tasks/${task.id}`;
        try {
          await updateDoc(doc(db, 'users', uid, 'tasks', task.id), {
            archived: nextArchived,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, path);
        }
      } else {
        const now = Date.now();
        setTasks((prev) => {
          const next = prev.map((t) =>
            t.id === task.id ? { ...t, archived: nextArchived, updatedAtMs: now } : t
          );
          saveLocalTasks(next);
          return next;
        });
      }
    },
    [uid, userDocReady]
  );

  const updateTaskDetails = useCallback(
    async (taskId: string, input: UpdateTaskInput) => {
      const title = sanitizeTitle(input.title);
      if (!title) return;
      const notes = sanitizeNotes(input.notes);
      const category = sanitizeCategory(input.category);
      const priority = sanitizePriority(input.priority);

      if (uid && userDocReady && db) {
        const path = `users/${uid}/tasks/${taskId}`;
        try {
          await updateDoc(doc(db, 'users', uid, 'tasks', taskId), {
            title,
            notes,
            category,
            priority,
            jalaliDate: input.jalaliDate,
            gregorianDate: input.gregorianDate,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, path);
        }
      } else {
        const now = Date.now();
        setTasks((prev) => {
          const next = prev.map((t) =>
            t.id === taskId
              ? {
                  ...t,
                  title,
                  notes,
                  category,
                  priority,
                  jalaliDate: input.jalaliDate,
                  gregorianDate: input.gregorianDate,
                  updatedAtMs: now,
                }
              : t
          );
          saveLocalTasks(next);
          return next;
        });
      }
    },
    [uid, userDocReady]
  );

  const restoreTaskToDate = useCallback(
    async (task: DailyTask, jalaliDate: string, gregorianDate: string) => {
      if (uid && userDocReady && db) {
        const path = `users/${uid}/tasks/${task.id}`;
        try {
          await updateDoc(doc(db, 'users', uid, 'tasks', task.id), {
            archived: false,
            completed: false,
            completedAt: '',
            jalaliDate,
            gregorianDate,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, path);
        }
      } else {
        const now = Date.now();
        setTasks((prev) => {
          const next = prev.map((t) =>
            t.id === task.id
              ? {
                  ...t,
                  archived: false,
                  completed: false,
                  completedAt: '',
                  jalaliDate,
                  gregorianDate,
                  updatedAtMs: now,
                }
              : t
          );
          saveLocalTasks(next);
          return next;
        });
      }
    },
    [uid, userDocReady]
  );

  const deleteTask = useCallback(
    async (taskId: string) => {
      if (uid && userDocReady && db) {
        const path = `users/${uid}/tasks/${taskId}`;
        try {
          await deleteDoc(doc(db, 'users', uid, 'tasks', taskId));
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, path);
        }
      } else {
        setTasks((prev) => {
          const next = prev.filter((t) => t.id !== taskId);
          saveLocalTasks(next);
          return next;
        });
      }
    },
    [uid, userDocReady]
  );

  const importLocalTasksToCloud = useCallback(async () => {
    if (!uid || !userDocReady || !db) return 0;
    const localItems = readLocalTasks();
    if (localItems.length === 0) return 0;

    const path = `users/${uid}/tasks`;
    let imported = 0;
    for (const item of localItems.slice(0, 50)) {
      const title = sanitizeTitle(item.title);
      if (
        !title ||
        !VALIDATION_LIMITS.JALALI_DATE_REGEX.test(item.jalaliDate) ||
        !VALIDATION_LIMITS.GREGORIAN_DATE_REGEX.test(item.gregorianDate)
      ) {
        continue;
      }
      try {
        await addDoc(collection(db, 'users', uid, 'tasks'), {
          ownerId: uid,
          title,
          notes: sanitizeNotes(item.notes || ''),
          category: sanitizeCategory(item.category),
          priority: sanitizePriority(item.priority),
          jalaliDate: item.jalaliDate,
          gregorianDate: item.gregorianDate,
          completed: Boolean(item.completed),
          archived: Boolean(item.archived),
          completedAt: item.completed ? (item.completedAt || new Date().toISOString()).slice(0, 40) : '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        imported += 1;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    }
    try {
      localStorage.removeItem(LOCAL_TASKS_KEY);
    } catch {
      // Ignore
    }
    setLocalTasksCountForImport(0);
    return imported;
  }, [uid, userDocReady]);

  const saveWidgetPreset = useCallback(
    async (
      input: Omit<WidgetConfig, 'id' | 'ownerId' | 'createdAtMs' | 'updatedAtMs'>
    ): Promise<boolean> => {
      const name = input.name.trim().slice(0, VALIDATION_LIMITS.WIDGET_NAME_MAX);
      if (!name) return false;
      const maxTasks = Math.max(
        VALIDATION_LIMITS.WIDGET_MAX_TASKS_MIN,
        Math.min(VALIDATION_LIMITS.WIDGET_MAX_TASKS_MAX, Math.round(input.maxTasks))
      );

      if (uid && userDocReady && db) {
        const path = `users/${uid}/widgets`;
        try {
          await addDoc(collection(db, 'users', uid, 'widgets'), {
            ownerId: uid,
            name,
            widgetType: input.widgetType,
            size: input.size,
            theme: input.theme,
            accent: input.accent,
            maxTasks,
            showDate: Boolean(input.showDate),
            showProgress: Boolean(input.showProgress),
            showCopyButton: Boolean(input.showCopyButton),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          return true;
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, path);
        }
      } else {
        const now = Date.now();
        const preset: WidgetConfig = {
          id: `widget_${now}_${Math.random().toString(36).slice(2, 6)}`,
          ownerId: 'local',
          name,
          widgetType: input.widgetType,
          size: input.size,
          theme: input.theme,
          accent: input.accent,
          maxTasks,
          showDate: Boolean(input.showDate),
          showProgress: Boolean(input.showProgress),
          showCopyButton: Boolean(input.showCopyButton),
          createdAtMs: now,
          updatedAtMs: now,
        };
        setWidgets((prev) => {
          const next = [preset, ...prev];
          saveLocalWidgets(next);
          return next;
        });
        return true;
      }
    },
    [uid, userDocReady]
  );

  const deleteWidgetPreset = useCallback(
    async (widgetId: string) => {
      if (uid && userDocReady && db) {
        const path = `users/${uid}/widgets/${widgetId}`;
        try {
          await deleteDoc(doc(db, 'users', uid, 'widgets', widgetId));
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, path);
        }
      } else {
        setWidgets((prev) => {
          const next = prev.filter((w) => w.id !== widgetId);
          saveLocalWidgets(next);
          return next;
        });
      }
    },
    [uid, userDocReady]
  );

  return {
    isFirebaseConfigured,
    user,
    authReady,
    authBusy,
    authError,
    theme,
    setTheme,
    toggleTheme,
    tasks,
    widgets,
    loadingData,
    localTasksCountForImport,
    signInWithGoogle,
    signOutUser,
    addTask,
    toggleTaskComplete,
    toggleTaskArchive,
    updateTaskDetails,
    restoreTaskToDate,
    deleteTask,
    importLocalTasksToCloud,
    saveWidgetPreset,
    deleteWidgetPreset,
  };
}
