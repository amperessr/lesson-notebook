// 週課表:以週為單位、填滿整個畫面的時間格。

import { h, icon, bus, navigate } from '../ui.js';
import { getState } from '../store.js';
import { occurrencesOn, studentName } from '../logic.js';
import * as D from '../dates.js';
import { lessonSheet, addLessonSheet } from './sheets.js';

let cursor = D.weekStart(D.today());

const STATUS_LABEL = { pending: '未登記', attended: '到課', leave: '請假', cancelled: '停課' };

/** 同一天時間重疊的課,並排顯示 */
function layout(list) {
  const items = list
    .map((o) => {
      const s = D.toMin(o.start);
      return { o, s, e: Math.max(D.toMin(o.end), s + 20) };
    })
    .sort((a, b) => a.s - b.s || a.e - b.e);
  const out = [];
  let cluster = [];
  let clusterEnd = -1;
  const flush = () => {
    const lanes = [];
    for (const it of cluster) {
      let i = lanes.findIndex((end) => end <= it.s);
      if (i < 0) { i = lanes.length; lanes.push(it.e); } else lanes[i] = it.e;
      it.lane = i;
    }
    for (const it of cluster) it.lanes = lanes.length;
    out.push(...cluster);
    cluster = [];
  };
  for (const it of items) {
    if (cluster.length && it.s >= clusterEnd) { flush(); clusterEnd = -1; }
    cluster.push(it);
    clusterEnd = Math.max(clusterEnd, it.e);
  }
  if (cluster.length) flush();
  return out;
}

// 課表有兩種檢視:週(時間格)與月(月曆)
let mode = 'week';
let monthCursor = D.monthOf(D.today());

const modeToggle = () => h('div', { class: 'mode', role: 'group', 'aria-label': '檢視方式' },
  [['week', '週'], ['month', '月']].map(([m, label]) => h('button', {
    type: 'button',
    class: `mode-btn${mode === m ? ' on' : ''}`,
    'aria-pressed': String(mode === m),
    onclick: () => {
      if (mode === m) return;
      if (m === 'month') monthCursor = D.monthOf(D.addDays(cursor, 3)); // 切到目前這一週所在的月份
      mode = m;
      bus.render();
    },
  }, label)));

export function weekView() {
  return mode === 'month' ? monthGrid() : weekGrid();
}

function monthGrid() {
  const state = getState();
  const t = D.today();
  const nowM = D.toMin(D.nowHM());
  const first = `${monthCursor}-01`;
  const rows = Math.ceil((D.weekdayOf(first) + D.monthDates(monthCursor).length) / 7);
  const dates = Array.from({ length: rows * 7 }, (_, i) => D.addDays(D.weekStart(first), i));
  const byDate = new Map(dates.map((d) => [d, occurrencesOn(state, d)]));
  const all = dates.filter((d) => D.monthOf(d) === monthCursor).flatMap((d) => byDate.get(d));

  const isOverdue = (o) => o.status === 'pending' && (o.date < t || (o.date === t && D.toMin(o.end) <= nowM));
  const count = (st) => all.filter((o) => o.status === st).length;
  const overdue = all.filter(isOverdue).length;
  const active = all.length - count('cancelled');
  const [year, month] = monthCursor.split('-').map(Number);
  const go = (n) => { monthCursor = D.addMonths(monthCursor, n); bus.render(); };
  const MAX = rows > 5 ? 3 : 4; // 每格最多列出幾堂,其餘以「+N」表示(六列的月份格子較矮)

  return h('section', { class: 'view week' },
    h('header', { class: 'week-head' },
      h('div', { class: 'week-title' },
        h('span', { class: 'eyebrow' }, `MONTH · ${year}`),
        h('h1', {}, h('span', { class: 'num' }, month), '月'),
      ),
      h('div', { class: 'week-nav' },
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': '上個月', onclick: () => go(-1) }, icon('prev')),
        h('button', { class: `chip-btn${monthCursor === D.monthOf(t) ? ' on' : ''}`, type: 'button', onclick: () => { monthCursor = D.monthOf(D.today()); bus.render(); } }, '本月'),
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': '下個月', onclick: () => go(1) }, icon('next')),
      ),
    ),
    h('div', { class: 'week-summary' },
      modeToggle(),
      h('p', {},
        active
          ? [
            h('span', {}, `共 ${active} 堂`),
            h('span', { class: 'dot pine' }, `到課 ${count('attended')}`),
            h('span', { class: 'dot amber' }, `請假 ${count('leave')}`),
            overdue ? h('span', { class: 'dot rose' }, `待登記 ${overdue}`) : null,
          ]
          : h('span', {}, '這個月沒有排課'),
      ),
      h('button', { class: 'btn primary add', type: 'button', onclick: () => addLessonSheet({ date: D.monthOf(t) === monthCursor ? t : first }) }, icon('plus'), '排課'),
    ),
    h('div', { class: 'mcal' },
      h('div', { class: 'mcal-wd' }, D.WD.map((w) => h('span', {}, w))),
      h('div', { class: 'mcal-grid', style: { '--rows': rows } },
        dates.map((d) => {
          const list = byDate.get(d);
          return h('button', {
            type: 'button',
            class: `mday${D.monthOf(d) !== monthCursor ? ' out' : ''}${d === t ? ' today' : ''}`,
            'aria-label': `${D.fmtDateLong(d)},${list.length ? `${list.length} 堂課` : '沒有課'},查看這一週`,
            // 點某一天 → 切回週檢視,看那一週的詳細時間並登記
            onclick: () => { cursor = D.weekStart(d); mode = 'week'; bus.render(); },
          },
            h('span', { class: 'mday-num num' }, D.parseISO(d).getDate()),
            list.slice(0, MAX).map((o) => h('span', { class: `mpill st-${o.status}${isOverdue(o) ? ' overdue' : ''}` }, studentName(state, o.studentId))),
            list.length > MAX ? h('span', { class: 'mmore' }, `+${list.length - MAX}`) : null,
          );
        }),
      ),
    ),
  );
}

function weekGrid() {
  const state = getState();
  const t = D.today();
  const nowM = D.toMin(D.nowHM());
  const dates = D.weekDates(cursor);
  const days = dates.map((d) => occurrencesOn(state, d));
  const all = days.flat();

  // 顯示的時間範圍:預設 10–21 點,有更早或更晚的課就自動延伸
  let lo = 10 * 60;
  let hi = 21 * 60;
  const consider = (s, e) => {
    lo = Math.min(lo, Math.floor(D.toMin(s) / 60) * 60);
    hi = Math.max(hi, Math.ceil(D.toMin(e) / 60) * 60);
  };
  for (const s of state.slots) if (!s.until || s.until >= dates[0]) consider(s.start, s.end);
  for (const o of all) consider(o.start, o.end);
  const span = hi - lo;
  const hours = span / 60;
  const pct = (m) => `${(((m - lo) / span) * 100).toFixed(3)}%`;

  const isOverdue = (o) => o.status === 'pending' && (o.date < t || (o.date === t && D.toMin(o.end) <= nowM));
  const count = (st) => all.filter((o) => o.status === st).length;
  const overdue = all.filter(isOverdue).length;
  const active = all.length - count('cancelled');

  const go = (n) => { cursor = D.addDays(cursor, n * 7); bus.render(); };
  const thisWeek = cursor === D.weekStart(t);

  const head = h('header', { class: 'week-head' },
    h('div', { class: 'week-title' },
      h('span', { class: 'eyebrow' }, `WEEK ${D.isoWeek(dates[0])} · ${D.parseISO(dates[3]).getFullYear()}`),
      // 同一個月只寫一次月份(12/7 — 13),跨月才完整寫出(12/28 — 1/3)
      h('h1', {},
        h('span', { class: 'num' }, D.fmtMD(dates[0])),
        h('i', {}, '—'),
        h('span', { class: 'num' }, D.monthOf(dates[0]) === D.monthOf(dates[6]) ? D.parseISO(dates[6]).getDate() : D.fmtMD(dates[6])),
      ),
    ),
    h('div', { class: 'week-nav' },
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': '上一週', onclick: () => go(-1) }, icon('prev')),
      h('button', { class: `chip-btn${thisWeek ? ' on' : ''}`, type: 'button', onclick: () => { cursor = D.weekStart(D.today()); bus.render(); } }, '本週'),
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': '下一週', onclick: () => go(1) }, icon('next')),
    ),
  );

  const summary = h('div', { class: 'week-summary' },
    modeToggle(),
    h('p', {},
      active
        ? [
          h('span', {}, `共 ${active} 堂`),
          h('span', { class: 'dot pine' }, `到課 ${count('attended')}`),
          h('span', { class: 'dot amber' }, `請假 ${count('leave')}`),
          overdue ? h('span', { class: 'dot rose' }, `待登記 ${overdue}`) : null,
        ]
        : h('span', {}, '這週沒有排課'),
    ),
    // 排課按鈕放在這裡而不是浮在課表上,才不會擋住右下角的課
    h('button', { class: 'btn primary add', type: 'button', onclick: () => addLessonSheet({ date: dates.includes(t) ? t : dates[0] }) }, icon('plus'), '排課'),
  );

  const dayHeads = h('div', { class: 'cal-days' },
    h('div', {}),
    dates.map((d, i) => h('button', {
      class: `day${d === t ? ' today' : ''}${i >= 5 ? ' weekend' : ''}`,
      type: 'button',
      'aria-label': `${D.fmtDateLong(d)},新增課程`,
      onclick: () => addLessonSheet({ date: d }),
    },
      h('span', { class: 'day-wd' }, D.WD[i]),
      h('span', { class: 'day-num num' }, D.parseISO(d).getDate()),
    )),
  );

  const hourLabels = h('div', { class: 'cal-hours' },
    Array.from({ length: hours }, (_, i) => h('span', { class: 'cal-hour num', style: { top: pct(lo + i * 60) } }, lo / 60 + i)),
  );

  const cols = dates.map((d, i) => {
    const col = h('div', { class: `cal-col${d === t ? ' today' : ''}`, style: { '--i': i } },
      layout(days[i]).map(({ o, s, e, lane, lanes }) => h('button', {
        class: `blk st-${o.status}${isOverdue(o) ? ' overdue' : ''}${e - s < 45 || lanes > 1 ? ' short' : ''}`,
        type: 'button',
        style: { top: pct(s), height: pct(lo + (e - s)), '--lane': lane, '--lanes': lanes },
        'aria-label': `${studentName(state, o.studentId)},${D.fmtDateLong(o.date)} ${o.start} 到 ${o.end},${STATUS_LABEL[o.status]}`,
        onclick: (ev) => { ev.stopPropagation(); lessonSheet(o); },
      },
        h('span', { class: 'blk-name' }, studentName(state, o.studentId)),
        h('span', { class: 'blk-time num' }, o.start),
      )),
      d === t && nowM >= lo && nowM <= hi ? h('div', { class: 'now', style: { top: pct(nowM) } }) : null,
    );
    // 點空白處:以半小時為單位,在該時間排課
    col.addEventListener('click', (ev) => {
      if (ev.target !== col) return;
      const rect = col.getBoundingClientRect();
      const m = lo + ((ev.clientY - rect.top) / rect.height) * span;
      addLessonSheet({ date: d, start: D.fromMin(Math.max(lo, Math.min(hi - 30, Math.floor(m / 30) * 30))) });
    });
    return col;
  });

  const empty = !state.students.length
    ? h('div', { class: 'cal-empty' },
      h('p', { class: 'cal-empty-title' }, '筆記本還是空的'),
      h('p', {}, '先建立第一位學生的檔案,再把上課時間排進課表。'),
      h('button', { class: 'btn primary', type: 'button', onclick: () => navigate('#/students') }, '建立學生檔案'),
    )
    : !state.slots.length && !state.lessons.length
      ? h('div', { class: 'cal-empty' },
        h('p', { class: 'cal-empty-title' }, '還沒有排課'),
        h('p', {}, '點上方的「排課」,或直接點課表上的空白時間。'),
      )
      : null;

  return h('section', { class: 'view week' },
    head,
    summary,
    h('div', { class: 'cal', style: { '--hours': hours } },
      dayHeads,
      h('div', { class: 'cal-scroll' },
        h('div', { class: 'cal-grid' }, hourLabels, cols),
        empty,
      ),
    ),
  );
}
