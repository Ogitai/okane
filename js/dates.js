// 日付の扱い
// 日付は "YYYY-MM-DD"、月は "YYYY-MM" の文字列で持つ。文字のまま比べても、前後が正しく分かる。
// new Date("2026-12-07") は世界標準時として読まれてずれるので、new Date(年, 月 - 1, 日) を使う。

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];
const pad = (n) => String(n).padStart(2, "0");

export function toDateStr(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function parse(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export const monthOf = (dateStr) => dateStr.slice(0, 7);

export function shiftMonth(ym, n) {
  const [y, m] = ym.split("-").map(Number);
  return monthOf(toDateStr(new Date(y, m - 1 + n, 1)));
}

export function shiftDate(dateStr, days) {
  const d = parse(dateStr);
  d.setDate(d.getDate() + days);
  return toDateStr(d);
}

export function daysBetween(from, to) {
  return Math.round((parse(to) - parse(from)) / 86400000);
}

// その月が何日まであるか（「次の月の0日目」は、今月の最後の日になる）
export function lastDay(ym) {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, m, 0).getDate();
}

// 31日など、その月にない日は月末の日にする
export function dateInMonth(ym, day) {
  return `${ym}-${pad(Math.min(day, lastDay(ym)))}`;
}

// 今日を含めて、月末まであと何日か
export function daysLeft(today) {
  return lastDay(monthOf(today)) - Number(today.slice(8)) + 1;
}

// 本当にある日付かどうか（2026-13-40 などを見つける）
export function isDate(s) {
  return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && toDateStr(parse(s)) === s;
}
export function isMonth(s) {
  return typeof s === "string" && isDate(`${s}-01`);
}

// 0 が日曜日、6 が土曜日
export const weekday = (dateStr) => parse(dateStr).getDay();

export function formatDate(dateStr) {
  const d = parse(dateStr);
  return `${d.getMonth() + 1}/${d.getDate()}（${WEEKDAYS[d.getDay()]}）`;
}
export function formatMonth(ym) {
  const [y, m] = ym.split("-").map(Number);
  return `${y}年${m}月`;
}
