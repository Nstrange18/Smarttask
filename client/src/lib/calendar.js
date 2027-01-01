import { taskDay } from "./tasks.js";

// Calendar days are "YYYY-MM-DD" strings. The math runs in UTC so daylight saving never skips or repeats a day.
const parse = day => new Date(`${day}T00:00:00Z`);
const format = date => date.toISOString().slice(0, 10);
const weights = { High: 0, Medium: 1, Low: 2 };

export function shiftDay(day, amount) {
  const date = parse(day);
  date.setUTCDate(date.getUTCDate() + amount);
  return format(date);
}

// Short months use their last day: one month after January 31 is February 28.
export function shiftMonth(day, amount) {
  const date = parse(day);
  const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + amount + 1, 0));
  last.setUTCDate(Math.min(date.getUTCDate(), last.getUTCDate()));
  return format(last);
}

// 0 is Sunday. Browsers without week data fall back to Sunday.
export function firstWeekday(locale = new Intl.DateTimeFormat().resolvedOptions().locale) {
  const info = new Intl.Locale(locale);
  return ((info.getWeekInfo?.() ?? info.weekInfo)?.firstDay ?? 7) % 7;
}

export const weekOffset = (day, weekStart = 0) => (parse(day).getUTCDay() - weekStart + 7) % 7;

// Whole weeks covering the month, including the neighbouring days that fill the first and last rows.
export function monthWeeks(day, weekStart = 0) {
  const month = day.slice(0, 7);
  const weeks = [];
  let start = shiftDay(`${month}-01`, -weekOffset(`${month}-01`, weekStart));
  do {
    const first = start;
    weeks.push(Array.from({ length: 7 }, (_, index) => shiftDay(first, index)));
    start = shiftDay(start, 7);
  } while (start.slice(0, 7) === month);
  return weeks;
}

// Open work first, then by priority. Tasks without a usable date are grouped under "".
export function tasksByDay(tasks) {
  const days = new Map();
  const rank = task => (task.status === "Completed" ? 10 : 0) + (weights[task.priority] ?? 1);
  for (const task of [...tasks].sort((a, b) => rank(a) - rank(b))) {
    const day = taskDay(task);
    if (days.has(day)) days.get(day).push(task);
    else days.set(day, [task]);
  }
  return days;
}

export const formatDay = (day, options = { weekday: "short", month: "short", day: "numeric" }) =>
  parse(day).toLocaleDateString(undefined, { ...options, timeZone: "UTC" });
