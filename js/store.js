// 資料儲存:全部存在這支裝置的 localStorage,不會上傳到任何地方。

import { emptyState, normalize, findStudent } from './logic.js';
import { today, addDays, weekdayOf } from './dates.js';

const KEY = 'lesson-notebook/v1';

let state = load();
const subs = new Set();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return normalize(JSON.parse(raw));
  } catch (err) {
    console.error('讀取資料失敗', err);
  }
  return emptyState();
}

function commit({ silent = false } = {}) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (err) {
    console.error('儲存資料失敗', err);
  }
  if (!silent) subs.forEach((fn) => fn());
}

const uid = () =>
  globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export const getState = () => state;

export function subscribe(fn) {
  subs.add(fn);
  return () => subs.delete(fn);
}

export const actions = {
  addStudent(data) {
    const stu = {
      id: uid(), name: '', firstLesson: '', instruments: '', guitarStart: '',
      fee: 0, notes: '', archived: false, createdAt: today(), ...data,
    };
    state.students.push(stu);
    commit();
    return stu;
  },

  updateStudent(id, patch, opts) {
    const stu = findStudent(state, id);
    if (!stu) return;
    const feeChanged = 'fee' in patch && Number(patch.fee) !== Number(stu.fee);
    Object.assign(stu, patch);
    if (feeChanged) {
      // 鐘點費調整只影響今天以後、還沒登記的課;已經上過的課維持當時的金額。
      const t = today();
      for (const l of state.lessons) {
        if (l.studentId === id && l.status === 'pending' && l.date >= t) l.fee = Number(patch.fee) || 0;
      }
    }
    commit(opts);
  },

  /** 封存:保留所有紀錄,但結束固定時段,課表不再自動排課 */
  setArchived(id, archived) {
    const stu = findStudent(state, id);
    if (!stu) return;
    stu.archived = archived;
    if (archived) {
      for (const s of state.slots.filter((x) => x.studentId === id)) endSlotInPlace(s);
      state.slots = state.slots.filter((s) => !s._remove);
    }
    commit();
  },

  deleteStudent(id) {
    state.students = state.students.filter((s) => s.id !== id);
    state.slots = state.slots.filter((s) => s.studentId !== id);
    state.lessons = state.lessons.filter((l) => l.studentId !== id);
    commit();
  },

  /** 每週固定時段:從 from 那天開始,每週同一天同一時間 */
  addSlot({ studentId, from, start, end }) {
    const slot = { id: uid(), studentId, weekday: weekdayOf(from), start, end, from, until: null };
    state.slots.push(slot);
    commit();
    return slot;
  },

  /** 結束固定時段:今天以後不再排課,過去的紀錄保留 */
  endSlot(id) {
    const slot = state.slots.find((s) => s.id === id);
    if (!slot) return;
    endSlotInPlace(slot);
    state.slots = state.slots.filter((s) => !s._remove);
    commit();
  },

  /** 單次課程(加課、補課) */
  addLesson({ studentId, date, start, end }) {
    const stu = findStudent(state, studentId);
    const lesson = {
      id: uid(), studentId, date, start, end, status: 'pending',
      content: '', next: '', fee: Number(stu?.fee) || 0, slotId: null, slotDate: null,
    };
    state.lessons.push(lesson);
    commit();
    return lesson;
  },

  /** 儲存一堂課;若是固定時段自動帶出的(virtual),此時才真正建立紀錄 */
  saveLesson(occ, patch) {
    if (occ.virtual) {
      state.lessons.push({
        id: uid(), studentId: occ.studentId, date: occ.date, start: occ.start, end: occ.end,
        status: 'pending', content: '', next: '', fee: occ.fee,
        slotId: occ.slotId, slotDate: occ.slotDate, ...patch,
      });
    } else {
      const l = state.lessons.find((x) => x.id === occ.id);
      if (!l) return;
      Object.assign(l, patch);
    }
    commit();
  },

  /** 刪除一堂課。固定時段的某一週:留下一筆 'skipped' 佔位,那一天就不會再自動帶出 */
  removeOccurrence(occ) {
    if (!occ.slotId) {
      state.lessons = state.lessons.filter((l) => l.id !== occ.id);
    } else if (occ.virtual) {
      state.lessons.push({
        id: uid(), studentId: occ.studentId, date: occ.date, start: occ.start, end: occ.end,
        status: 'skipped', content: '', next: '', fee: 0, slotId: occ.slotId, slotDate: occ.slotDate,
      });
    } else {
      const l = state.lessons.find((x) => x.id === occ.id);
      if (l) Object.assign(l, { status: 'skipped', content: '', next: '', fee: 0 });
    }
    commit();
  },

  /** 刪除整個每週固定時段(排錯時用)。有實際紀錄的課保留成單次課程,其餘一併清掉 */
  deleteSlot(id) {
    state.slots = state.slots.filter((s) => s.id !== id);
    const hasRecord = (l) => l.status === 'attended' || l.status === 'leave' || (l.content || '').trim() || (l.next || '').trim();
    state.lessons = state.lessons.filter((l) => l.slotId !== id || (l.status !== 'skipped' && hasRecord(l)));
    for (const l of state.lessons) if (l.slotId === id) { l.slotId = null; l.slotDate = null; }
    commit();
  },

  deleteLesson(id) {
    state.lessons = state.lessons.filter((l) => l.id !== id);
    commit();
  },

  replaceAll(raw) {
    state = normalize(raw);
    commit();
  },

  clearAll() {
    state = emptyState();
    commit();
  },
};

function endSlotInPlace(slot) {
  const until = addDays(today(), -1);
  if (slot.until && slot.until <= until) return;
  if (until < slot.from) slot._remove = true; // 還沒開始過,直接移除
  else slot.until = until;
}

export const exportJSON = () => JSON.stringify({ app: 'lesson-notebook', exportedAt: new Date().toISOString(), ...state }, null, 2);
