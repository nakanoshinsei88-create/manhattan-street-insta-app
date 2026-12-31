// Japanese national holidays & date formatting utilities

const WEEKDAYS_JP = ['日', '月', '火', '水', '木', '金', '土'];

export const ENGLISH_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

/**
 * Compute Vernal Equinox (春分の日) day in March for 2000-2099
 */
function getVernalEquinoxDay(year) {
  if (year >= 2000 && year <= 2099) {
    return Math.floor(20.8431 + 0.242194 * (year - 1980) - Math.floor((year - 1980) / 4));
  }
  return 20;
}

/**
 * Compute Autumnal Equinox (秋分の日) day in September for 2000-2099
 */
function getAutumnalEquinoxDay(year) {
  if (year >= 2000 && year <= 2099) {
    return Math.floor(23.2488 + 0.242194 * (year - 1980) - Math.floor((year - 1980) / 4));
  }
  return 23;
}

/**
 * Nth weekday of a month (1-indexed month, weekday 0=Sun..6=Sat, nth 1-indexed)
 */
function getNthWeekday(year, month, weekday, nth) {
  const firstDay = new Date(year, month - 1, 1).getDay();
  const offset = (weekday - firstDay + 7) % 7;
  return 1 + offset + (nth - 1) * 7;
}

/**
 * Format YYYY-MM-DD key
 */
export function toDateKey(year, month, day) {
  const m = String(month).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

/**
 * Parse YYYY-MM-DD safely into { year, month, day }
 */
export function parseDateKey(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const match = dateStr.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!match) return null;
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3])
  };
}

/**
 * Returns Map<string, string> of 'YYYY-MM-DD' -> holiday name for a given year.
 * Includes fixed holidays, Happy Mondays, equinoxes, 振替休日, and 国民の休日.
 */
export function getJapaneseHolidaysForYear(year) {
  const map = new Map();

  const add = (month, day, name) => {
    map.set(toDateKey(year, month, day), name);
  };

  // Fixed holidays (current law, 2020+)
  add(1, 1, '元日');
  add(2, 11, '建国記念の日');
  add(2, 23, '天皇誕生日');
  add(4, 29, '昭和の日');
  add(5, 3, '憲法記念日');
  add(5, 4, 'みどりの日');
  add(5, 5, 'こどもの日');
  add(8, 11, '山の日');
  add(11, 3, '文化の日');
  add(11, 23, '勤労感謝の日');

  // Happy Monday holidays
  add(1, getNthWeekday(year, 1, 1, 2), '成人の日');
  add(7, getNthWeekday(year, 7, 1, 3), '海の日');
  add(9, getNthWeekday(year, 9, 1, 3), '敬老の日');
  add(10, getNthWeekday(year, 10, 1, 2), 'スポーツの日');

  // Equinoxes
  add(3, getVernalEquinoxDay(year), '春分の日');
  add(9, getAutumnalEquinoxDay(year), '秋分の日');

  // 振替休日 (Substitute holidays): if a national holiday falls on Sunday,
  // the next non-holiday day becomes a substitute holiday.
  const baseEntries = Array.from(map.entries());
  for (const [key] of baseEntries) {
    const parsed = parseDateKey(key);
    const dt = new Date(parsed.year, parsed.month - 1, parsed.day);
    if (dt.getDay() === 0) {
      let next = new Date(parsed.year, parsed.month - 1, parsed.day + 1);
      while (map.has(toDateKey(next.getFullYear(), next.getMonth() + 1, next.getDate()))) {
        next.setDate(next.getDate() + 1);
      }
      if (next.getFullYear() === year) {
        map.set(toDateKey(next.getFullYear(), next.getMonth() + 1, next.getDate()), '振替休日');
      }
    }
  }

  // 国民の休日 (Citizen's holiday): weekday sandwiched between two national holidays
  for (let m = 1; m <= 12; m++) {
    const daysInMonth = new Date(year, m, 0).getDate();
    for (let d = 2; d <= daysInMonth - 1; d++) {
      const currKey = toDateKey(year, m, d);
      if (map.has(currKey)) continue;
      const dt = new Date(year, m - 1, d);
      if (dt.getDay() === 0) continue;
      const prevKey = toDateKey(year, m, d - 1);
      const nextKey = toDateKey(year, m, d + 1);
      if (map.has(prevKey) && map.has(nextKey)) {
        map.set(currKey, '国民の休日');
      }
    }
  }

  return map;
}

/**
 * Determine if a given YYYY-MM-DD is a default closed day for Manhattan Street
 * (Sunday, Monday, or Japanese national holiday)
 */
export function getDefaultClosedInfo(year, month, day, holidayMap) {
  const dt = new Date(year, month - 1, day);
  const dow = dt.getDay();
  const key = toDateKey(year, month, day);
  const holidayName = holidayMap ? holidayMap.get(key) : null;

  const isSunday = dow === 0;
  const isMonday = dow === 1;
  const isHoliday = Boolean(holidayName);

  return {
    isClosed: isSunday || isMonday || isHoliday,
    reason: holidayName || (isSunday ? '日曜' : isMonday ? '月曜' : '')
  };
}

/**
 * Get Japanese weekday character (日..土)
 */
export function getWeekdayJP(dateStr) {
  const parsed = parseDateKey(dateStr);
  if (!parsed) return '';
  const dt = new Date(parsed.year, parsed.month - 1, parsed.day);
  return WEEKDAYS_JP[dt.getDay()];
}

/**
 * Format date as "2026.12.25（金）" (for Type B photo label)
 */
export function formatDotDateJP(dateStr) {
  const parsed = parseDateKey(dateStr);
  if (!parsed) return '';
  const m = String(parsed.month).padStart(2, '0');
  const d = String(parsed.day).padStart(2, '0');
  const w = getWeekdayJP(dateStr);
  return `${parsed.year}.${m}.${d}（${w}）`;
}

/**
 * Format date as "12月25日（金）" (for captions)
 */
export function formatMonthDayJP(dateStr) {
  const parsed = parseDateKey(dateStr);
  if (!parsed) return '';
  const w = getWeekdayJP(dateStr);
  return `${parsed.month}月${parsed.day}日（${w}）`;
}

/**
 * Format date as "11/19（木）" (for Type C notice canvas highlight)
 */
export function formatSlashDateJP(dateStr) {
  const parsed = parseDateKey(dateStr);
  if (!parsed) return '';
  const w = getWeekdayJP(dateStr);
  return `${parsed.month}/${parsed.day}（${w}）`;
}

/**
 * Format date range cleanly
 */
export function formatDateRangeJP(startStr, endStr, style = 'monthDay') {
  const fmt = style === 'slash' ? formatSlashDateJP : formatMonthDayJP;
  if (!startStr) return '';
  const s = fmt(startStr);
  if (!endStr || endStr === startStr) return s;
  const e = fmt(endStr);
  return `${s}〜${e}`;
}

/**
 * Get default target year/month = next month from today
 */
export function getNextMonthYearMonth(now = new Date()) {
  const y = now.getFullYear();
  const m = now.getMonth() + 1; // 1..12
  if (m === 12) {
    return { year: y + 1, month: 1 };
  }
  return { year: y, month: m + 1 };
}

/**
 * Get today's date as YYYY-MM-DD in local timezone
 */
export function getTodayDateKey(now = new Date()) {
  return toDateKey(now.getFullYear(), now.getMonth() + 1, now.getDate());
}
