// 設定:備份、還原、安裝到主畫面的說明。

import { h, confirmDialog, toast } from '../ui.js';
import { getState, actions, exportJSON } from '../store.js';
import * as D from '../dates.js';
import { native, plugin } from '../native.js';

async function exportBackup() {
  const name = `教課紀錄備份-${D.today()}.json`;
  // App 裡不能像瀏覽器那樣直接下載:先寫成暫存檔,再開系統的分享選單(可存到檔案、雲端硬碟或傳給自己)
  if (native) {
    try {
      const Filesystem = plugin('Filesystem');
      const Share = plugin('Share');
      const { uri } = await Filesystem.writeFile({ path: name, data: exportJSON(), directory: 'CACHE', encoding: 'utf8' });
      await Share.share({ title: name, files: [uri], dialogTitle: '儲存或分享備份檔' });
    } catch (err) {
      if (!/cancel/i.test(String(err?.message || err))) toast('匯出失敗,請再試一次');
    }
    return;
  }
  const file = new File([exportJSON()], name, { type: 'application/json' });
  // iPhone 上從主畫面開啟時無法直接下載檔案,改用系統的分享選單(可存到「檔案」)
  if (navigator.standalone && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); } catch { /* 使用者取消 */ }
    return;
  }
  const url = URL.createObjectURL(file);
  const a = h('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  toast('已匯出備份檔');
}

function importBackup() {
  const input = h('input', { type: 'file', accept: 'application/json,.json' });
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;
    let data;
    try {
      data = JSON.parse(await file.text());
      if (!Array.isArray(data.students) || !Array.isArray(data.lessons)) throw new Error('format');
    } catch {
      return toast('這不是有效的備份檔');
    }
    const cur = getState();
    const ok = await confirmDialog({
      title: '用備份檔取代目前的資料?',
      body: `備份檔內有 ${data.students.length} 位學生、${data.lessons.length} 筆上課紀錄。目前這支裝置上的 ${cur.students.length} 位學生、${cur.lessons.length} 筆紀錄會被完全取代,無法復原。`,
      okLabel: '取代',
      danger: true,
    });
    if (!ok) return;
    actions.replaceAll(data);
    toast('已還原備份');
  });
  input.click();
}

async function clearAll() {
  const s = getState();
  const ok = await confirmDialog({
    title: '清除所有資料?',
    body: `${s.students.length} 位學生、${s.lessons.length} 筆上課紀錄會全部刪除,無法復原。建議先匯出備份。`,
    okLabel: '全部清除',
    danger: true,
  });
  if (ok) { actions.clearAll(); toast('已清除'); }
}

export function settingsView() {
  const s = getState();
  const installed = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;

  return h('section', { class: 'view page' },
    h('header', { class: 'page-head' }, h('div', {}, h('span', { class: 'eyebrow' }, 'SETTINGS · 教課紀錄'), h('h1', {}, '設定'))),

    h('section', { class: 'block' },
      h('div', { class: 'block-head' }, h('h2', {}, '備份')),
      h('p', { class: 'muted' },
        `資料只存在這支裝置上(目前 ${s.students.length} 位學生、${s.lessons.length} 筆上課紀錄),不會上傳。${native ? '換手機或移除 App 前' : '換手機或清除瀏覽器資料前'},請先匯出備份檔。`),
      h('div', { class: 'btn-row' },
        h('button', { class: 'btn primary', type: 'button', onclick: exportBackup }, '匯出備份檔'),
        h('button', { class: 'btn ghost', type: 'button', onclick: importBackup }, '從備份檔還原'),
      ),
    ),

    !native && h('section', { class: 'block' },
      h('div', { class: 'block-head' }, h('h2', {}, '加到手機主畫面'), installed ? h('span', { class: 'status st-attended' }, '已安裝') : null),
      h('ol', { class: 'steps' },
        h('li', {}, h('b', {}, 'iPhone:'), '用 Safari 開啟這個頁面 → 點下方的「分享」→「加入主畫面」。'),
        h('li', {}, h('b', {}, 'Android:'), '用 Chrome 開啟這個頁面 → 右上角選單 →「加到主畫面」或「安裝應用程式」。'),
      ),
      h('p', { class: 'muted' }, '安裝後會像一般 App 一樣有圖示、全螢幕開啟,沒有網路也能使用。'),
    ),

    h('section', { class: 'block' },
      h('div', { class: 'block-head' }, h('h2', {}, '計算方式')),
      h('ul', { class: 'steps plain' },
        h('li', {}, '到課率 = 到課次數 ÷(到課 + 請假)。停課與還沒登記的課不列入。'),
        h('li', {}, '每月收入 = 當月所有「到課」課程的鐘點費加總。請假與停課不計。'),
        h('li', {}, '每堂課的鐘點費預設帶入學生檔案的金額,可以在單堂課裡個別調整。'),
      ),
    ),

    h('div', { class: 'danger-zone' },
      h('button', { class: 'link danger', type: 'button', onclick: clearAll }, '清除所有資料'),
    ),
  );
}
