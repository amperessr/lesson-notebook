// 各種從底部滑出的面板:登記一堂課、排課、學生資料表單。

import { h, openSheet, closeSheet, confirmDialog, toast, field, bind, seg, navigate, autosize } from '../ui.js';
import { getState, actions } from '../store.js';
import { findStudent, lastNextFor, slotText } from '../logic.js';
import * as D from '../dates.js';

const STATUS = [
  { value: 'attended', label: '到課', tone: 'pine' },
  { value: 'leave', label: '請假', tone: 'amber' },
  { value: 'cancelled', label: '停課', tone: 'mute' },
];

/** 登記/編輯一堂課:出席、課程內容、下次進度 */
export function lessonSheet(occ) {
  const state = getState();
  const stu = findStudent(state, occ.studentId);
  const d = {
    date: occ.date, start: occ.start, end: occ.end, status: occ.status,
    content: occ.content || '', next: occ.next || '', fee: occ.fee ?? stu?.fee ?? 0,
  };
  const prev = lastNextFor(state, occ);
  const slot = occ.slotId ? state.slots.find((x) => x.id === occ.slotId) : null;

  openSheet(stu ? stu.name : '課程', (close) => {
    const save = (e) => {
      e.preventDefault();
      if (!d.date || !d.start || !d.end) return toast('請填寫日期與時間');
      if (d.end <= d.start) return toast('結束時間要晚於開始時間');
      actions.saveLesson(occ, { ...d, fee: Number(d.fee) || 0 });
      close();
      toast('已儲存');
    };
    // 排錯時:刪除這一堂(固定時段的其他週不受影響)
    const removeOne = async () => {
      const ok = await confirmDialog({
        title: '刪除這一堂?',
        body: slot
          ? `${D.fmtDateLong(occ.date)} 這一堂會從課表上移除,出席與內容紀錄也會一併刪除。其他週的固定課不受影響。`
          : '這堂課會從課表上移除,出席與內容紀錄也會一併刪除。',
        okLabel: '刪除這一堂',
        danger: true,
      });
      if (!ok) return;
      actions.removeOccurrence(occ);
      close();
      toast('已刪除這一堂');
    };
    // 排錯時:把整個每週固定時段拿掉
    const removeSlot = async () => {
      const ok = await confirmDialog({
        title: '刪除整個每週固定時段?',
        body: `${stu ? stu.name : ''} ${slotText(slot)} 會從每一週的課表上移除。已經登記到課或請假、或寫過內容的課會保留下來,其餘全部刪除。`,
        okLabel: '刪除固定時段',
        danger: true,
      });
      if (!ok) return;
      actions.deleteSlot(slot.id);
      close();
      toast('已刪除每週固定時段');
    };

    return h('form', { class: 'form', onsubmit: save },
      h('p', { class: 'sheet-sub' },
        D.fmtDateLong(occ.date), ` ${occ.start}–${occ.end}`,
        occ.slotId ? h('span', { class: 'tag' }, '每週固定') : h('span', { class: 'tag' }, '單次'),
      ),
      h('div', { class: 'field' },
        h('span', { class: 'field-label' }, '出席'),
        seg(STATUS, d.status === 'pending' ? null : d.status, (v) => { d.status = v ?? 'pending'; }, { toggle: true }),
        h('span', { class: 'field-hint' }, '再點一次可取消選取。停課不列入到課率,也不計收入。'),
      ),
      prev && h('div', { class: 'memo' },
        h('span', { class: 'memo-tag' }, `上次(${D.fmtMD(prev.date)})預定的進度`),
        h('p', {}, prev.next),
      ),
      field('這堂課的內容', autosize(h('textarea', { rows: 3, placeholder: '今天教了什麼、練習狀況…', ...bind(d, 'content') }))),
      field('下次上課的進度', autosize(h('textarea', { rows: 2, placeholder: '下次要接著上的內容、回家作業…', ...bind(d, 'next') }))),
      // 調課與改費用比較少用,收合起來,讓「儲存」不用捲動就看得到
      h('details', { class: 'more' },
        h('summary', {}, '調課、改時間或鐘點費'),
        h('div', { class: 'more-body' },
          h('div', { class: 'row' },
            field('日期', h('input', { type: 'date', ...bind(d, 'date') })),
            field('鐘點費', h('input', { type: 'number', inputmode: 'numeric', min: 0, step: 1, ...bind(d, 'fee') })),
          ),
          h('div', { class: 'row' },
            field('開始', h('input', { type: 'time', ...bind(d, 'start') })),
            field('結束', h('input', { type: 'time', ...bind(d, 'end') })),
          ),
          occ.slotId && h('p', { class: 'field-hint' }, '在這裡改日期或時間只會調動這一堂,不影響之後每週的固定時段。'),
        ),
      ),
      h('button', { class: 'btn primary block', type: 'submit' }, '儲存'),
      h('div', { class: 'sheet-links' },
        stu && h('button', { class: 'link', type: 'button', onclick: () => closeSheet().then(() => navigate(`#/student/${stu.id}`)) }, '查看學生檔案'),
        h('button', { class: 'link danger', type: 'button', onclick: removeOne }, '刪除這一堂'),
      ),
      slot && h('div', { class: 'sheet-links end' },
        h('button', { class: 'link danger', type: 'button', onclick: removeSlot }, '排錯了?刪除整個每週固定時段'),
      ),
    );
  });
}

/** 排課:每週固定,或單次(加課、補課) */
export function addLessonSheet({ date, start, studentId, mode = 'weekly' } = {}) {
  const state = getState();
  const students = state.students.filter((s) => !s.archived);
  if (!students.length) {
    toast('請先建立學生檔案');
    return studentFormSheet();
  }
  const startHM = start || '19:00';
  const d = {
    studentId: studentId || students[0].id,
    mode,
    date: date || D.today(),
    start: startHM,
    end: D.fromMin(Math.min(D.toMin(startHM) + 60, 23 * 60 + 59)),
  };
  let duration = 60;

  openSheet('排課', (close) => {
    const hint = h('span', { class: 'field-hint' });
    const dateLabel = h('span', { class: 'field-label' });
    const endInput = h('input', { type: 'time', required: true, ...bind(d, 'end') });
    endInput.addEventListener('input', () => {
      if (d.end > d.start) duration = D.toMin(d.end) - D.toMin(d.start);
    });
    const startInput = h('input', {
      type: 'time', required: true, value: d.start,
      oninput: (e) => {
        d.start = e.target.value;
        if (!d.start) return;
        d.end = D.fromMin(Math.min(D.toMin(d.start) + duration, 23 * 60 + 59));
        endInput.value = d.end;
      },
    });
    const sync = () => {
      dateLabel.textContent = d.mode === 'weekly' ? '第一堂的日期' : '日期';
      hint.textContent = !d.date ? ''
        : d.mode === 'weekly'
          ? `從這天起,每週${D.WD[D.weekdayOf(d.date)]}同一時間都會自動出現在課表上。`
          : '只排這一堂,適合加課或補課。';
    };
    sync();

    const save = (e) => {
      e.preventDefault();
      if (!d.date || !d.start || !d.end) return toast('請填寫日期與時間');
      if (d.end <= d.start) return toast('結束時間要晚於開始時間');
      if (d.mode === 'weekly') actions.addSlot({ studentId: d.studentId, from: d.date, start: d.start, end: d.end });
      else actions.addLesson({ studentId: d.studentId, date: d.date, start: d.start, end: d.end });
      close();
      toast(d.mode === 'weekly' ? '已加入每週固定課表' : '已排入課表');
    };

    return h('form', { class: 'form', onsubmit: save },
      field('學生', h('select', { onchange: (e) => { d.studentId = e.target.value; } },
        students.map((s) => h('option', { value: s.id, selected: s.id === d.studentId }, s.name)),
      )),
      h('div', { class: 'field' },
        h('span', { class: 'field-label' }, '排課方式'),
        seg([{ value: 'weekly', label: '每週固定' }, { value: 'single', label: '單次' }], d.mode, (v) => { d.mode = v; sync(); }),
      ),
      h('label', { class: 'field' },
        dateLabel,
        h('input', { type: 'date', required: true, value: d.date, oninput: (e) => { d.date = e.target.value; sync(); } }),
        hint,
      ),
      h('div', { class: 'row' }, field('開始', startInput), field('結束', endInput)),
      h('button', { class: 'btn primary block', type: 'submit' }, '加入課表'),
    );
  });
}

/** 新增/編輯學生基本資料 */
export function studentFormSheet(stu) {
  const nowYm = D.monthOf(D.today());
  const t = stu?.guitarStart ? D.tenure(stu.guitarStart, nowYm) : null;
  const d = {
    name: stu?.name ?? '',
    firstLesson: stu?.firstLesson ?? '',
    instruments: stu?.instruments ?? '',
    years: t ? String(t.years) : '',
    months: t ? String(t.months) : '',
    fee: stu?.fee ?? '',
  };

  openSheet(stu ? '編輯學生資料' : '新增學生', (close) => {
    const save = (e) => {
      e.preventDefault();
      const name = d.name.trim();
      if (!name) return toast('請填寫學生姓名');
      const hasTenure = d.years !== '' || d.months !== '';
      const total = (Math.max(0, parseInt(d.years, 10) || 0)) * 12 + Math.max(0, parseInt(d.months, 10) || 0);
      const data = {
        name,
        firstLesson: d.firstLesson,
        instruments: d.instruments.trim(),
        guitarStart: hasTenure ? D.addMonths(nowYm, -total) : '',
        fee: Math.max(0, Number(d.fee) || 0),
      };
      if (stu) {
        actions.updateStudent(stu.id, data);
        close();
        toast('已更新');
      } else {
        const created = actions.addStudent(data);
        closeSheet().then(() => navigate(`#/student/${created.id}`));
        toast('已建立學生檔案');
      }
    };

    return h('form', { class: 'form', onsubmit: save },
      field('學生姓名', h('input', { type: 'text', required: true, autocomplete: 'off', placeholder: '姓名', ...bind(d, 'name') })),
      field('第一次上課時間', h('input', { type: 'date', ...bind(d, 'firstLesson') })),
      field('學過的樂器', h('input', { type: 'text', autocomplete: 'off', placeholder: '例如:鋼琴、烏克麗麗', ...bind(d, 'instruments') })),
      h('div', { class: 'field' },
        h('span', { class: 'field-label' }, '吉他學齡'),
        h('div', { class: 'row tight' },
          h('label', { class: 'unit' }, h('input', { type: 'number', inputmode: 'numeric', min: 0, max: 80, 'aria-label': '吉他學齡(年)', ...bind(d, 'years') }), h('span', {}, '年')),
          h('label', { class: 'unit' }, h('input', { type: 'number', inputmode: 'numeric', min: 0, max: 11, 'aria-label': '吉他學齡(個月)', ...bind(d, 'months') }), h('span', {}, '個月')),
        ),
        h('span', { class: 'field-hint' }, '填目前的學齡即可,之後會隨時間自動增加。'),
      ),
      field('每堂課的鐘點費', h('input', { type: 'number', inputmode: 'numeric', min: 0, step: 1, placeholder: '0', ...bind(d, 'fee') }),
        stu ? '調整後只影響今天以後還沒登記的課。' : null),
      h('button', { class: 'btn primary block', type: 'submit' }, stu ? '儲存' : '建立檔案'),
    );
  });
}
