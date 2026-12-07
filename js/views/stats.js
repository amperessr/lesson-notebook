// 每月統計:到課率與收入。

import { h, icon, money, bus } from '../ui.js';
import { getState } from '../store.js';
import { monthStats } from '../logic.js';
import * as D from '../dates.js';

let month = D.monthOf(D.today());

const pctText = (r) => (r == null ? '—' : `${Math.round(r * 100)}%`);

export function statsView() {
  const state = getState();
  const t = D.today();
  const { rows, total } = monthStats(state, month, t);
  const isThisMonth = month === D.monthOf(t);
  const go = (n) => { month = D.addMonths(month, n); bus.render(); };
  const pending = total.overdue + total.upcoming;

  return h('section', { class: 'view page stats' },
    h('header', { class: 'page-head' },
      h('div', {}, h('span', { class: 'eyebrow' }, '每月統計'), h('h1', {}, D.fmtMonth(month))),
      h('div', { class: 'week-nav' },
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': '上個月', onclick: () => go(-1) }, icon('prev')),
        h('button', { class: `chip-btn${isThisMonth ? ' on' : ''}`, type: 'button', onclick: () => { month = D.monthOf(D.today()); bus.render(); } }, '本月'),
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': '下個月', onclick: () => go(1) }, icon('next')),
      ),
    ),
    h('div', { class: 'strings', 'aria-hidden': 'true' }, Array.from({ length: 6 }, () => h('i'))),

    h('div', { class: 'hero' },
      h('div', { class: 'hero-cell' },
        h('span', { class: 'hero-label' }, '到課率'),
        h('span', { class: 'hero-num num' }, pctText(total.rate)),
        h('div', { class: 'meter', role: 'img', 'aria-label': `到課率 ${pctText(total.rate)}` },
          h('i', { style: { width: `${Math.round((total.rate ?? 0) * 100)}%` } })),
        h('span', { class: 'hero-sub' }, `到課 ${total.attended} · 請假 ${total.leave}`),
      ),
      h('div', { class: 'hero-cell income' },
        h('span', { class: 'hero-label' }, '本月收入'),
        h('span', { class: 'hero-num num' }, money(total.income)),
        h('span', { class: 'hero-sub' },
          pending ? `還有 ${pending} 堂未登記,全數到課可達 ${money(total.income + total.expected)}` : `共 ${total.attended} 堂到課`),
      ),
    ),

    total.overdue
      ? h('p', { class: 'notice' }, `有 ${total.overdue} 堂已經過了日期但還沒登記,登記後統計才會完整。`)
      : null,

    h('section', { class: 'block' },
      h('div', { class: 'block-head' }, h('h2', {}, '各學生'), h('span', { class: 'muted' }, '到課率 = 到課 ÷(到課 + 請假)')),
      rows.length
        ? h('div', { class: 'table', role: 'table' },
          h('div', { class: 'tr th', role: 'row' },
            h('span', { role: 'columnheader' }, '學生'),
            h('span', { role: 'columnheader' }, '到課'),
            h('span', { role: 'columnheader' }, '請假'),
            h('span', { role: 'columnheader' }, '到課率'),
            h('span', { role: 'columnheader' }, '收入'),
          ),
          rows.map((r) => h('a', { class: 'tr', role: 'row', href: `#/student/${r.studentId}` },
            h('span', { role: 'cell', class: 'td-name' }, r.name),
            h('span', { role: 'cell', class: 'num' }, r.attended),
            h('span', { role: 'cell', class: 'num' }, r.leave),
            h('span', { role: 'cell', class: 'num' }, pctText(r.rate)),
            h('span', { role: 'cell', class: 'num' }, money(r.income)),
          )),
          h('div', { class: 'tr tf', role: 'row' },
            h('span', { role: 'cell' }, '合計'),
            h('span', { role: 'cell', class: 'num' }, total.attended),
            h('span', { role: 'cell', class: 'num' }, total.leave),
            h('span', { role: 'cell', class: 'num' }, pctText(total.rate)),
            h('span', { role: 'cell', class: 'num' }, money(total.income)),
          ),
        )
        : h('p', { class: 'muted' }, '這個月沒有課程。'),
      total.cancelled ? h('p', { class: 'muted small' }, `另有 ${total.cancelled} 堂停課,不列入到課率與收入。`) : null,
    ),
  );
}
