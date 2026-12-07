// 日期工具:全部使用本地時間的 'YYYY-MM-DD' / 'YYYY-MM' / 'HH:MM' 字串,避免時區換算問題。

export const WD = ['一', '二', '三', '四', '五', '六', '日'];

export const pad = (n) => String(n).padStart(2, '0');

export function toISO(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseISO(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export const today = () => toISO(new Date());

export function nowHM() {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function addDays(iso, n) {
  const d = parseISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

/** 星期一 = 0 … 星期日 = 6 */
export const weekdayOf = (iso) => (parseISO(iso).getDay() + 6) % 7;

export const weekStart = (iso) => addDays(iso, -weekdayOf(iso));

export const weekDates = (startIso) => Array.from({ length: 7 }, (_, i) => addDays(startIso, i));

export function toMin(hm) {
  const [h, m] = hm.split(':').map(Number);
  return h * 60 + m;
}

export const fromMin = (min) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;

export const monthOf = (iso) => iso.slice(0, 7);

export function addMonths(ym, n) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export function monthDates(ym) {
  const [y, m] = ym.split('-').map(Number);
  const n = new Date(y, m, 0).getDate();
  return Array.from({ length: n }, (_, i) => `${ym}-${pad(i + 1)}`);
}

export function fmtMD(iso) {
  const d = parseISO(iso);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

export function fmtYMD(iso) {
  const d = parseISO(iso);
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
}

export function fmtDateLong(iso) {
  const d = parseISO(iso);
  return `${d.getMonth() + 1}月${d.getDate()}日(週${WD[weekdayOf(iso)]})`;
}

export function fmtMonth(ym) {
  const [y, m] = ym.split('-').map(Number);
  return `${y}年${m}月`;
}

/** 從開始學的年月算到現在,共幾年幾個月 */
export function tenure(startYm, nowYm) {
  const [y1, m1] = startYm.split('-').map(Number);
  const [y2, m2] = nowYm.split('-').map(Number);
  const total = Math.max(0, (y2 - y1) * 12 + (m2 - m1));
  return { years: Math.floor(total / 12), months: total % 12, total };
}

export function tenureText(startYm, nowYm) {
  if (!startYm) return '';
  const { years, months } = tenure(startYm, nowYm);
  if (!years && !months) return '未滿 1 個月';
  return [years ? `${years} 年` : '', months ? `${months} 個月` : ''].filter(Boolean).join(' ');
}

/** ISO 週次(每年第幾週,週一為一週的開始) */
export function isoWeek(iso) {
  const thu = parseISO(addDays(weekStart(iso), 3));
  const jan4 = `${thu.getFullYear()}-01-04`;
  const firstThu = parseISO(addDays(weekStart(jan4), 3));
  return 1 + Math.round((thu - firstThu) / (7 * 86400000));
}
