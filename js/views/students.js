// 學生名單與單一學生的檔案頁。

import { h, icon, money, confirmDialog, toast, navigate, debounce, autosize, bus } from '../ui.js';
import { getState, actions } from '../store.js';
import { findStudent, activeSlots, slotText, studentHistory, studentTotals } from '../logic.js';
import * as D from '../dates.js';
import { studentFormSheet, addLessonSheet, lessonSheet } from './sheets.js';

const STATUS_LABEL = { pending: '未登記', attended: '到課', leave: '請假', cancelled: '停課' };

let showArchived = false;
let historyLimit = 20;
let historyFor = null;

const chips = (text) =>
  (text || '').split(/[、,,\/\s]+/).filter(Boolean).map((x) => h('span', { class: 'chip' }, x));

export function studentsView() {
  const state = getState();
  const t = D.today();
  const nowYm = D.monthOf(t);
  const sorted = [...state.students].sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'));
  const current = sorted.filter((s) => !s.archived);
  const archived = sorted.filter((s) => s.archived);

  const card = (s, i) => {
    const slots = activeSlots(state, s.id, t);
    return h('a', { class: `stu-card${s.archived ? ' archived' : ''}`, href: `#/student/${s.id}`, style: { '--n': i } },
      h('div', { class: 'stu-card-main' },
        h('h3', {}, s.name),
        h('p', { class: 'stu-card-meta' },
          slots.length ? slots.map((x) => slotText(x)).join('、') : (s.archived ? '已封存' : '尚未排固定時段'),
        ),
        (s.instruments || s.guitarStart) && h('div', { class: 'chips' },
          s.guitarStart && h('span', { class: 'chip strong' }, `吉他 ${D.tenureText(s.guitarStart, nowYm)}`),
          chips(s.instruments),
        ),
      ),
      h('div', { class: 'stu-card-fee' }, h('span', { class: 'num' }, money(s.fee)), h('small', {}, '每堂')),
    );
  };

  return h('section', { class: 'view page' },
    h('header', { class: 'page-head' },
      h('div', {}, h('span', { class: 'eyebrow' }, `${current.length} 位學生`), h('h1', {}, '學生檔案')),
      h('button', { class: 'btn primary', type: 'button', onclick: () => studentFormSheet() }, icon('plus'), '新增'),
    ),
    h('div', { class: 'strings', 'aria-hidden': 'true' }, Array.from({ length: 6 }, () => h('i'))),
    current.length
      ? h('div', { class: 'stack' }, current.map(card))
      : h('div', { class: 'empty' },
        h('p', { class: 'cal-empty-title' }, '還沒有學生'),
        h('p', {}, '建立學生檔案後,就能排課、登記出席,並自動統計到課率與收入。'),
        h('button', { class: 'btn primary', type: 'button', onclick: () => studentFormSheet() }, '新增第一位學生'),
      ),
    archived.length
      ? h('div', { class: 'archived-block' },
        h('button', { class: 'link', type: 'button', onclick: () => { showArchived = !showArchived; bus.render(); } },
          showArchived ? '收起已封存的學生' : `顯示已封存的學生(${archived.length})`),
        showArchived && h('div', { class: 'stack' }, archived.map(card)),
      )
      : null,
  );
}

export function studentView(id) {
  const state = getState();
  const s = findStudent(state, id);
  if (!s) {
    return h('section', { class: 'view page' },
      h('a', { class: 'back', href: '#/students' }, icon('back'), '學生檔案'),
      h('div', { class: 'empty' }, h('p', {}, '找不到這位學生。')),
    );
  }
  if (historyFor !== id) { historyFor = id; historyLimit = 20; }

  const t = D.today();
  const nowYm = D.monthOf(t);
  const slots = activeSlots(state, id, t);
  const history = studentHistory(state, id);
  const totals = studentTotals(state, id);

  // 注意事項與進度:打字時自動儲存,不重畫畫面(避免游標跳掉)
  const saved = h('span', { class: 'autosave' }, '');
  const saveNotes = debounce((value) => {
    actions.updateStudent(id, { notes: value }, { silent: true });
    saved.textContent = '已自動儲存';
  }, 500);
  const notes = autosize(h('textarea', {
    class: 'notes',
    rows: 5,
    placeholder: '個性與學習習慣、手型問題、喜歡的曲風、目前練到哪裡、家長交代的事…',
    value: s.notes || '',
    oninput: (e) => { saved.textContent = '儲存中…'; saveNotes(e.target.value); },
    onblur: (e) => saveNotes.flush(e.target.value),
  }));

  const fact = (label, value) => h('div', { class: 'fact' }, h('dt', {}, label), h('dd', {}, value || '—'));

  const archive = async () => {
    if (s.archived) { actions.setArchived(id, false); return toast('已取消封存'); }
    const ok = await confirmDialog({
      title: `封存 ${s.name}?`,
      body: '所有上課紀錄都會保留,但固定時段會結束,課表不再自動排課。之後可以隨時取消封存。',
      okLabel: '封存',
    });
    if (ok) { actions.setArchived(id, true); toast('已封存'); }
  };
  const remove = async () => {
    const ok = await confirmDialog({
      title: `刪除 ${s.name}?`,
      body: `這會一併刪除這位學生的 ${history.length} 筆上課紀錄,過去月份的到課率與收入也會跟著改變,而且無法復原。只是暫停上課的話,建議改用「封存」。`,
      okLabel: '永久刪除',
      danger: true,
    });
    if (ok) { actions.deleteStudent(id); navigate('#/students'); toast('已刪除'); }
  };
  const endSlot = async (slot) => {
    const ok = await confirmDialog({
      title: '結束這個固定時段?',
      body: `${slotText(slot)} 從今天起不再自動排課,已經登記過的紀錄會保留。`,
      okLabel: '結束時段',
    });
    if (ok) actions.endSlot(slot.id);
  };

  return h('section', { class: 'view page student' },
    h('a', { class: 'back', href: '#/students' }, icon('back'), '學生檔案'),
    h('header', { class: 'page-head' },
      h('div', {},
        h('span', { class: 'eyebrow' }, s.archived ? '已封存' : '學生檔案'),
        h('h1', {}, s.name),
      ),
      h('button', { class: 'btn ghost', type: 'button', onclick: () => studentFormSheet(s) }, '編輯'),
    ),
    h('div', { class: 'strings', 'aria-hidden': 'true' }, Array.from({ length: 6 }, () => h('i'))),

    h('dl', { class: 'facts' },
      fact('第一次上課', s.firstLesson ? h('span', { class: 'num' }, D.fmtYMD(s.firstLesson)) : ''),
      fact('吉他學齡', D.tenureText(s.guitarStart, nowYm)),
      fact('每堂鐘點費', h('span', { class: 'num' }, money(s.fee))),
      fact('累計', `到課 ${totals.attended} · 請假 ${totals.leave}`),
      h('div', { class: 'fact wide' }, h('dt', {}, '學過的樂器'), h('dd', {}, s.instruments ? h('div', { class: 'chips' }, chips(s.instruments)) : '—')),
    ),

    h('section', { class: 'block' },
      h('div', { class: 'block-head' }, h('h2', {}, '注意事項與進度'), saved),
      notes,
    ),

    h('section', { class: 'block' },
      h('div', { class: 'block-head' },
        h('h2', {}, '每週固定時段'),
        !s.archived && h('button', { class: 'link', type: 'button', onclick: () => addLessonSheet({ studentId: id, mode: 'weekly' }) }, '+ 排課'),
      ),
      slots.length
        ? h('ul', { class: 'list' }, slots.map((slot) => h('li', {},
          h('span', {}, slotText(slot), slot.from > t ? h('small', {}, ` (${D.fmtMD(slot.from)} 起)`) : null),
          h('button', { class: 'link danger', type: 'button', onclick: () => endSlot(slot) }, '結束'),
        )))
        : h('p', { class: 'muted' }, s.archived ? '已封存,沒有固定時段。' : '還沒有固定時段。'),
    ),

    h('section', { class: 'block' },
      h('div', { class: 'block-head' }, h('h2', {}, '上課紀錄'), h('span', { class: 'muted' }, history.length ? `${history.length} 筆` : '')),
      history.length
        ? [
          h('ul', { class: 'history' }, history.slice(0, historyLimit).map((l) => h('li', {},
            h('button', { type: 'button', onclick: () => lessonSheet({ ...l, virtual: false }) },
              h('div', { class: 'history-top' },
                h('span', { class: 'num' }, D.fmtYMD(l.date)),
                h('span', { class: 'muted' }, `週${D.WD[D.weekdayOf(l.date)]} ${l.start}`),
                h('span', { class: `status st-${l.status}` }, STATUS_LABEL[l.status]),
              ),
              l.content && h('p', {}, l.content),
              l.next && h('p', { class: 'history-next' }, h('b', {}, '下次'), l.next),
            ),
          ))),
          history.length > historyLimit
            ? h('button', { class: 'link', type: 'button', onclick: () => { historyLimit += 30; bus.render(); } }, '顯示更早的紀錄')
            : null,
        ]
        : h('p', { class: 'muted' }, '在課表上點一堂課登記出席與內容後,就會出現在這裡。'),
    ),

    h('div', { class: 'danger-zone' },
      h('button', { class: 'link', type: 'button', onclick: archive }, s.archived ? '取消封存' : '封存這位學生'),
      h('button', { class: 'link danger', type: 'button', onclick: remove }, '刪除這位學生'),
    ),
  );
}
