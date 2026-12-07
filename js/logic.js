// 純邏輯:不碰畫面也不碰儲存,方便單獨測試。
//
// 資料結構
//   students: { id, name, firstLesson, instruments, guitarStart('YYYY-MM'), fee, notes, archived }
//   slots:    每週固定時段 { id, studentId, weekday(一=0), start, end, from, until }
//   lessons:  實際有紀錄的課 { id, studentId, date, start, end, status, content, next, fee, slotId, slotDate }
//             status: 'pending' 未登記 | 'attended' 到課 | 'leave' 請假 | 'cancelled' 停課
//             slotId + slotDate 表示「這筆紀錄取代了哪個固定時段的哪一天」,調課後仍對得起來。

import { weekdayOf, monthDates, WD } from './dates.js';

export const emptyState = () => ({ version: 1, students: [], slots: [], lessons: [] });

export function normalize(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  return {
    version: 1,
    students: Array.isArray(s.students) ? s.students : [],
    slots: Array.isArray(s.slots) ? s.slots : [],
    lessons: Array.isArray(s.lessons) ? s.lessons : [],
  };
}

export const findStudent = (state, id) => state.students.find((s) => s.id === id);

export const studentName = (state, id) => findStudent(state, id)?.name ?? '(已刪除的學生)';

export const slotText = (slot) => `每週${WD[slot.weekday]} ${slot.start}–${slot.end}`;

export const byTime = (a, b) =>
  a.date.localeCompare(b.date) || a.start.localeCompare(b.start) || a.end.localeCompare(b.end);

/** 還在進行中的固定時段 */
export function activeSlots(state, studentId, todayIso) {
  return state.slots
    .filter((s) => s.studentId === studentId && (!s.until || s.until >= todayIso))
    .sort((a, b) => a.weekday - b.weekday || a.start.localeCompare(b.start));
}

/** 某一天所有的課:已有紀錄的 + 固定時段自動帶出的(virtual) */
export function occurrencesOn(state, date) {
  const wd = weekdayOf(date);
  // 'skipped' = 這一堂被刪除了(只佔住固定時段的那一天,不顯示也不列入統計)
  const out = state.lessons.filter((l) => l.date === date && l.status !== 'skipped').map((l) => ({ ...l, virtual: false }));
  const replaced = new Set(
    state.lessons.filter((l) => l.slotId && l.slotDate === date).map((l) => l.slotId),
  );
  for (const s of state.slots) {
    if (s.weekday !== wd || date < s.from) continue;
    if (s.until && date > s.until) continue;
    if (replaced.has(s.id)) continue;
    const stu = findStudent(state, s.studentId);
    if (!stu) continue;
    out.push({
      id: `v:${s.id}:${date}`,
      virtual: true,
      slotId: s.id,
      slotDate: date,
      studentId: s.studentId,
      date,
      start: s.start,
      end: s.end,
      status: 'pending',
      content: '',
      next: '',
      fee: Number(stu.fee) || 0,
    });
  }
  return out.sort(byTime);
}

/** 這堂課之前,最近一次寫下的「下次上課的進度」 */
export function lastNextFor(state, occ) {
  let best = null;
  for (const l of state.lessons) {
    if (l.studentId !== occ.studentId || l.id === occ.id) continue;
    if (l.status === 'skipped' || !l.next || !l.next.trim()) continue;
    const before = l.date < occ.date || (l.date === occ.date && l.start < occ.start);
    if (!before) continue;
    if (!best || byTime(l, best) > 0) best = l;
  }
  return best;
}

export function studentHistory(state, studentId) {
  return state.lessons.filter((l) => l.studentId === studentId && l.status !== 'skipped').sort((a, b) => byTime(b, a));
}

export function studentTotals(state, studentId) {
  let attended = 0;
  let leave = 0;
  for (const l of state.lessons) {
    if (l.studentId !== studentId) continue;
    if (l.status === 'attended') attended++;
    else if (l.status === 'leave') leave++;
  }
  return { attended, leave };
}

const rate = (attended, leave) => (attended + leave ? attended / (attended + leave) : null);

/**
 * 某個月的到課與收入統計。
 *   到課率 = 到課 ÷ (到課 + 請假);停課與未登記不列入。
 *   收入   = 所有「到課」課程的鐘點費加總。
 *   overdue  = 日期已過但還沒登記的課
 *   expected = 尚未登記的課若全數到課,還會增加的收入
 */
export function monthStats(state, ym, todayIso) {
  const per = new Map();
  const row = (id) => {
    if (!per.has(id)) {
      per.set(id, {
        studentId: id, attended: 0, leave: 0, cancelled: 0,
        overdue: 0, upcoming: 0, income: 0, expected: 0,
      });
    }
    return per.get(id);
  };
  for (const d of monthDates(ym)) {
    for (const o of occurrencesOn(state, d)) {
      const r = row(o.studentId);
      const fee = Number(o.fee) || 0;
      if (o.status === 'attended') { r.attended++; r.income += fee; }
      else if (o.status === 'leave') r.leave++;
      else if (o.status === 'cancelled') r.cancelled++;
      else {
        if (d < todayIso) r.overdue++; else r.upcoming++;
        r.expected += fee;
      }
    }
  }
  const rows = [...per.values()]
    .map((r) => ({ ...r, name: studentName(state, r.studentId), rate: rate(r.attended, r.leave) }))
    .sort((a, b) => b.income - a.income || a.name.localeCompare(b.name, 'zh-Hant'));
  const total = rows.reduce(
    (t, r) => {
      for (const k of ['attended', 'leave', 'cancelled', 'overdue', 'upcoming', 'income', 'expected']) t[k] += r[k];
      return t;
    },
    { attended: 0, leave: 0, cancelled: 0, overdue: 0, upcoming: 0, income: 0, expected: 0 },
  );
  total.rate = rate(total.attended, total.leave);
  return { rows, total };
}
