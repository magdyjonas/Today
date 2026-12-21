/**
 * Exact Solar Hijri (Jalali / هجری شمسی) Calendar Engine
 * Uses the standard Borkowski/Jalali arithmetic conversion with Saturday-first Persian weeks.
 */

export interface JalaliDateParts {
  jy: number;
  jm: number; // 1..12
  jd: number; // 1..31
}

export interface GregorianDateParts {
  gy: number;
  gm: number; // 1..12
  gd: number; // 1..31
}

export const PERSIAN_MONTHS: readonly string[] = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
] as const;

export const PERSIAN_WEEKDAYS: readonly string[] = [
  'شنبه',
  'یکشنبه',
  'دوشنبه',
  'سه‌شنبه',
  'چهارشنبه',
  'پنج‌شنبه',
  'جمعه',
] as const;

export const PERSIAN_WEEKDAYS_SHORT: readonly string[] = [
  'ش',
  'ی',
  'د',
  'س',
  'چ',
  'پ',
  'ج',
] as const;

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toPersianDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

// Breaks for Borkowski Jalali conversion
const JALALI_BREAKS = [
  -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097,
  2192, 2262, 2324, 2394, 2456, 3178,
];

function jalCal(jy: number): { leap: number; gy: number; march: number } {
  const bl = JALALI_BREAKS.length;
  const gy = jy + 621;
  let leapJ = -14;
  let jp = JALALI_BREAKS[0];
  let jump = 0;

  for (let i = 1; i < bl; i += 1) {
    const jm = JALALI_BREAKS[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + Math.trunc(jump / 33) * 8 + Math.trunc((jump % 33) / 4);
    jp = jm;
  }

  let n = jy - jp;
  leapJ = leapJ + Math.trunc(n / 33) * 8 + Math.trunc(((n % 33) + 3) / 4);
  if (jump % 33 === 4 && jump - n === 4) {
    leapJ += 1;
  }

  const leapG =
    Math.trunc(gy / 4) - Math.trunc(((Math.trunc(gy / 100) + 1) * 3) / 4) - 150;
  const march = 20 + leapJ - leapG;

  if (jump - n < 6) {
    n = n - jump + Math.trunc((jump + 4) / 33) * 33;
  }
  let leap = (((n + 1) % 33) - 1) % 4;
  if (leap === -1) {
    leap = 4;
  }

  return { leap, gy, march };
}

function g2d(gy: number, gm: number, gd: number): number {
  let d =
    Math.trunc(((gy + Math.trunc((gm - 8) / 6) + 100100) * 1461) / 4) +
    Math.trunc((153 * ((gm + 9) % 12) + 2) / 5) +
    gd -
    34840408;
  d = d - Math.trunc((Math.trunc((gy + 100100 + Math.trunc((gm - 8) / 6)) / 100) * 3) / 4) + 752;
  return d;
}

function d2g(jdn: number): GregorianDateParts {
  let j = 4 * jdn + 139361631;
  j = j + Math.trunc((Math.trunc((4 * jdn + 183187720) / 146097) * 3) / 4) * 4 - 3908;
  const i = Math.trunc((j % 1461) / 4) * 5 + 308;
  const gd = Math.trunc((i % 153) / 5) + 1;
  const gm = (Math.trunc(i / 153) % 12) + 1;
  const gy = Math.trunc(j / 1461) - 100100 + Math.trunc((8 - gm) / 6);
  return { gy, gm, gd };
}

function j2d(jy: number, jm: number, jd: number): number {
  const r = jalCal(jy);
  return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - Math.trunc(jm / 7) * (jm - 7) + jd - 1;
}

function d2j(jdn: number): JalaliDateParts {
  const gy = d2g(jdn).gy;
  let jy = gy - 621;
  const r = jalCal(jy);
  const jdn1f = g2d(gy, 3, r.march);
  let k = jdn - jdn1f;

  if (k >= 0) {
    if (k <= 185) {
      const jm = 1 + Math.trunc(k / 31);
      const jd = (k % 31) + 1;
      return { jy, jm, jd };
    }
    k -= 186;
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) {
      k += 1;
    }
  }
  const jm = 7 + Math.trunc(k / 30);
  const jd = (k % 30) + 1;
  return { jy, jm, jd };
}

export function gregorianToJalali(gy: number, gm: number, gd: number): JalaliDateParts {
  return d2j(g2d(gy, gm, gd));
}

export function jalaliToGregorian(jy: number, jm: number, jd: number): GregorianDateParts {
  return d2g(j2d(jy, jm, jd));
}

export function isJalaliLeapYear(jy: number): boolean {
  return jalCal(jy).leap === 0;
}

export function getJalaliMonthLength(jy: number, jm: number): number {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return isJalaliLeapYear(jy) ? 30 : 29;
}

export function formatJalaliKey(jy: number, jm: number, jd: number): string {
  return `${jy}-${pad2(jm)}-${pad2(jd)}`;
}

export function formatGregorianKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function parseJalaliKey(key: string): JalaliDateParts {
  const [y, m, d] = key.split('-').map(Number);
  return { jy: y, jm: m, jd: d };
}

export function parseGregorianKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

export function gregorianKeyToJalaliKey(gregorianKey: string): string {
  const [y, m, d] = gregorianKey.split('-').map(Number);
  const j = gregorianToJalali(y, m, d);
  return formatJalaliKey(j.jy, j.jm, j.jd);
}

export function jalaliKeyToGregorianKey(jalaliKey: string): string {
  const { jy, jm, jd } = parseJalaliKey(jalaliKey);
  const g = jalaliToGregorian(jy, jm, jd);
  return `${g.gy}-${pad2(g.gm)}-${pad2(g.gd)}`;
}

export function getTodayKeys(): {
  jalaliDate: string;
  gregorianDate: string;
  date: Date;
  jalali: JalaliDateParts;
} {
  const now = new Date();
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0, 0);
  const gregorianDate = formatGregorianKey(date);
  const jalali = gregorianToJalali(date.getFullYear(), date.getMonth() + 1, date.getDate());
  const jalaliDate = formatJalaliKey(jalali.jy, jalali.jm, jalali.jd);
  return { jalaliDate, gregorianDate, date, jalali };
}

export function shiftGregorianKey(
  gregorianKey: string,
  deltaDays: number
): { jalaliDate: string; gregorianDate: string } {
  const d = parseGregorianKey(gregorianKey);
  d.setDate(d.getDate() + deltaDays);
  const nextGregorian = formatGregorianKey(d);
  return {
    gregorianDate: nextGregorian,
    jalaliDate: gregorianKeyToJalaliKey(nextGregorian),
  };
}

/**
 * Saturday = 0, Sunday = 1, ..., Friday = 6
 */
export function getJalaliWeekdayIndex(date: Date): number {
  return (date.getDay() + 1) % 7;
}

export function formatJalaliLong(gregorianKey: string): string {
  const date = parseGregorianKey(gregorianKey);
  const weekday = PERSIAN_WEEKDAYS[getJalaliWeekdayIndex(date)];
  const j = gregorianToJalali(date.getFullYear(), date.getMonth() + 1, date.getDate());
  const monthName = PERSIAN_MONTHS[j.jm - 1];
  return `${weekday}، ${toPersianDigits(j.jd)} ${monthName} ${toPersianDigits(j.jy)}`;
}

export function formatJalaliMedium(jalaliKey: string): string {
  const { jy, jm, jd } = parseJalaliKey(jalaliKey);
  return `${toPersianDigits(jd)} ${PERSIAN_MONTHS[jm - 1]} ${toPersianDigits(jy)}`;
}

export function formatJalaliShort(jalaliKey: string): string {
  const { jm, jd } = parseJalaliKey(jalaliKey);
  return `${toPersianDigits(jd)} ${PERSIAN_MONTHS[jm - 1]}`;
}

export function formatJalaliMonthYear(jy: number, jm: number): string {
  return `${PERSIAN_MONTHS[jm - 1]} ${toPersianDigits(jy)}`;
}

export interface CalendarCell {
  jalaliDate: string;
  gregorianDate: string;
  day: number;
  inCurrentMonth: boolean;
}

export function getJalaliMonthGrid(jy: number, jm: number): (CalendarCell | null)[] {
  const firstG = jalaliToGregorian(jy, jm, 1);
  const firstDate = new Date(firstG.gy, firstG.gm - 1, firstG.gd, 12, 0, 0, 0);
  const startOffset = getJalaliWeekdayIndex(firstDate); // 0 = Saturday
  const daysInMonth = getJalaliMonthLength(jy, jm);

  const cells: (CalendarCell | null)[] = [];
  for (let i = 0; i < startOffset; i += 1) {
    cells.push(null);
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const g = jalaliToGregorian(jy, jm, day);
    cells.push({
      jalaliDate: formatJalaliKey(jy, jm, day),
      gregorianDate: `${g.gy}-${pad2(g.gm)}-${pad2(g.gd)}`,
      day,
      inCurrentMonth: true,
    });
  }
  return cells;
}

export function getJalaliWeekDays(anchorGregorianKey: string): {
  jalaliDate: string;
  gregorianDate: string;
  weekdayName: string;
  shortLabel: string;
}[] {
  const anchorDate = parseGregorianKey(anchorGregorianKey);
  const offsetFromSaturday = getJalaliWeekdayIndex(anchorDate);
  const saturday = new Date(anchorDate);
  saturday.setDate(anchorDate.getDate() - offsetFromSaturday);

  const days = [];
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(saturday);
    d.setDate(saturday.getDate() + i);
    const gKey = formatGregorianKey(d);
    const jKey = gregorianKeyToJalaliKey(gKey);
    days.push({
      jalaliDate: jKey,
      gregorianDate: gKey,
      weekdayName: PERSIAN_WEEKDAYS[i],
      shortLabel: formatJalaliShort(jKey),
    });
  }
  return days;
}

export function getJalaliMonthDays(jy: number, jm: number): {
  jalaliDate: string;
  gregorianDate: string;
  day: number;
}[] {
  const len = getJalaliMonthLength(jy, jm);
  const days = [];
  for (let day = 1; day <= len; day += 1) {
    const g = jalaliToGregorian(jy, jm, day);
    days.push({
      jalaliDate: formatJalaliKey(jy, jm, day),
      gregorianDate: `${g.gy}-${pad2(g.gm)}-${pad2(g.gd)}`,
      day,
    });
  }
  return days;
}

export function formatRelativeDayLabel(gregorianKey: string, todayGregorianKey: string): string {
  const diffMs =
    parseGregorianKey(gregorianKey).getTime() - parseGregorianKey(todayGregorianKey).getTime();
  const diffDays = Math.round(diffMs / 86_400_000);
  if (diffDays === 0) return 'امروز';
  if (diffDays === -1) return 'دیروز';
  if (diffDays === 1) return 'فردا';
  if (diffDays < 0) return `${toPersianDigits(Math.abs(diffDays))} روز پیش`;
  return `${toPersianDigits(diffDays)} روز دیگر`;
}
