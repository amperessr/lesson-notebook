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
      h('div', {}, h('span', { class: 'eyebrow' }, 'MONTHLY · 每月統計'), h('h1', { class: 'num' }, month.replace('-', ' / '))),
      h('div', { class: 'week-nav' },
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': '上個月', onclick: () => go(-1) }, icon('prev')),
        h('button', { class: `chip-btn${isThisMonth ? ' on' : ''}`, type: 'button', onclick: () => { month = D.monthOf(D.today()); bus.render(); } }, '本月'),
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': '下個月', onclick: () => go(1) }, icon('next')),
      ),
    ),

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
      h('div', { class: 'block-head' }, h('h2', {}, 'STUDENTS · 各學生')),
      rows.length
        ? h('ul', { class: 'rows' }, rows.map((r) => h('li', {},
          h('a', { href: `#/student/${r.studentId}`, 'aria-label': `${r.name},到課 ${r.attended}、請假 ${r.leave},到課率 ${pctText(r.rate)},收入 ${money(r.income)}` },
            h('span', { class: 'av', 'aria-hidden': 'true' }, [...r.name].pop()),
            h('span', { class: 'nm' }, r.name, h('small', {}, `到課 ${r.attended} · 請假 ${r.leave}`)),
            h('span', { class: 'rt num' }, pctText(r.rate)),
            h('span', { class: 'inc num' }, money(r.income)),
          ),
        )))
        : h('p', { class: 'muted' }, '這個月沒有課程。'),
      h('p', { class: 'muted small' },
        '到課率 = 到課 ÷(到課 + 請假)。',
        total.cancelled ? `另有 ${total.cancelled} 堂停課,不列入到課率與收入。` : null),
    ),
  );
}
