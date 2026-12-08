// 在 GitHub 雲端的 Android 模擬器裡,實際操作安裝好的 App 並截圖。
// 只在 .github/workflows/android.yml 裡執行(由 tools/emulator-check.sh 呼叫)。
// 做法:測試版的 App 可以用瀏覽器的除錯通道連進去,直接在 App 的畫面裡點按鈕、讀資料。

import { execSync } from 'node:child_process';
import { writeFileSync, appendFileSync } from 'node:fs';

const PKG = 'io.github.amperessr.lessonnotebook';
const OUT = 'out';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sh = (cmd) => execSync(cmd, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const shot = (name) => writeFileSync(`${OUT}/${name}.png`, execSync('adb exec-out screencap -p', { maxBuffer: 64 * 1024 * 1024 }));
const results = [];
const note = (ok, what, detail = '') => {
  const line = `${ok ? 'PASS' : 'FAIL'}  ${what}${detail ? `  →  ${detail}` : ''}`;
  results.push(line);
  console.log(line);
};
const topActivity = () => (sh('adb shell dumpsys activity activities').match(/topResumedActivity=.*? ([\w.]+\/[\w.$]+)/) || [])[1] || '?';

// 雲端模擬器很慢,系統常跳出「Pixel Launcher 沒有回應」的對話框,會把返回鍵吃掉。按返回鍵之前先把它關掉。
const focus = () => (sh('adb shell dumpsys window').match(/mCurrentFocus=.*/) || [''])[0];
async function clearSystemDialogs() {
  for (let i = 0; i < 4 && /Not Responding|isn't responding/i.test(focus()); i++) {
    sh('adb shell uiautomator dump /sdcard/ui.xml');
    const xml = sh('adb exec-out cat /sdcard/ui.xml');
    const m = xml.match(/text="Wait"[^>]*bounds="[(d+),(d+)][(d+),(d+)]"/);
    if (m) sh(`adb shell input tap ${(+m[1] + +m[3]) >> 1} ${(+m[2] + +m[4]) >> 1}`);
    else sh('adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS');
    await sleep(1500);
  }
}
async function pressBack() {
  await clearSystemDialogs();
  sh('adb shell input keyevent KEYCODE_BACK');
}

let ws, seq = 0;
const pending = new Map();

async function connect() {
  ws?.close();
  const pid = sh(`adb shell pidof ${PKG}`).trim();
  sh(`adb forward tcp:9222 localabstract:webview_devtools_remote_${pid}`);
  let page;
  for (let i = 0; i < 30 && !page; i++) {
    try {
      const list = await (await fetch('http://127.0.0.1:9222/json')).json();
      page = list.find((p) => p.type === 'page' && p.url.startsWith('https://localhost'));
    } catch { /* 還沒準備好 */ }
    if (!page) await sleep(1000);
  }
  if (!page) throw new Error('連不上 App 的畫面');
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  };
}

/** 在 App 的畫面裡執行一段 JavaScript,回傳結果 */
async function js(expression) {
  const id = ++seq;
  const reply = new Promise((res) => pending.set(id, res));
  ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true, userGesture: true } }));
  // App 被關掉時不會有回應,等 8 秒就放棄,免得整個測試卡住
  const msg = await Promise.race([reply, sleep(8000).then(() => { throw new Error('App 沒有回應(可能已經離開)'); })]);
  if (msg.result?.exceptionDetails) throw new Error(msg.result.exceptionDetails.exception?.description || 'JS 錯誤');
  return msg.result?.result?.value;
}

const clickText = (text) => js(`(() => {
  const el = [...document.querySelectorAll('button, a')].find((e) => e.textContent.trim() === ${JSON.stringify(text)});
  if (!el) return false; el.click(); return true; })()`);

async function main() {
  await connect();
  await sleep(1500);

  // 1 基本狀態
  const info = await js(`JSON.stringify({
    native: !!window.Capacitor?.isNativePlatform?.(), platform: window.Capacitor?.getPlatform?.(),
    core: typeof window.capacitorExports, sw: !!navigator.serviceWorker?.controller,
    safeTop: getComputedStyle(document.documentElement).getPropertyValue('--safe-t'),
    insetTop: (() => { const d = document.createElement('div'); d.style.paddingTop = 'env(safe-area-inset-top, 0px)'; document.body.append(d); const v = getComputedStyle(d).paddingTop; d.remove(); return v; })(),
    insetBottom: (() => { const d = document.createElement('div'); d.style.paddingTop = 'env(safe-area-inset-bottom, 0px)'; document.body.append(d); const v = getComputedStyle(d).paddingTop; d.remove(); return v; })(),
    fonts: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family).filter((v, i, a) => a.indexOf(v) === i),
    ua: navigator.userAgent })`);
  appendFileSync(`${OUT}/steps.log`, `info ${info}\n`);
  const I = JSON.parse(info);
  note(I.native && I.platform === 'android', 'App 以原生模式執行', `${I.platform}`);
  note(I.core === 'object', 'Capacitor 核心程式已載入');
  note(!I.sw, '沒有註冊離線快取(安裝版不需要)');
  // 舊版 WebView(< 140)由 Capacitor 在外層留邊,網頁裡量到的會是 0;新版才會有數值。兩種都正常,這裡只記錄。
  note(true, '狀態列與底部橫條的留邊方式', `網頁內量到 上 ${I.insetTop} / 下 ${I.insetBottom}`);
  shot('02-home');

  // 2 新增學生
  await js(`location.hash = '#/students'`); await sleep(800);
  shot('03-students');
  note(await clickText('新增第一位學生') || await clickText('新增'), '開啟新增學生表單'); await sleep(800);
  await js(`(() => { const set = (sel, v) => { const el = document.querySelector(sel); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); };
    const inputs = [...document.querySelectorAll('.sheet-layer input')];
    const fill = (el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); };
    fill(inputs.find((i) => i.type === 'text'), '測試學生');
    fill(inputs.filter((i) => i.type === 'number').at(-1), '800'); })()`);
  shot('04-student-form');
  await js(`document.querySelector('.sheet-layer form').requestSubmit()`); await sleep(1200);
  const saved = await js(`JSON.parse(localStorage.getItem('lesson-notebook/v1')).students.map((s) => s.name + ':' + s.fee).join(',')`);
  note(saved === '測試學生:800', '學生資料有存進手機', saved);
  shot('05-student-page');

  // 3 排一堂每週固定課,再登記到課
  note(await clickText('+ 排課'), '開啟排課表單'); await sleep(800);
  await js(`document.querySelector('.sheet-layer form').requestSubmit()`); await sleep(1000);
  await js(`location.hash = '#/week'`); await sleep(1000);
  shot('06-week-with-lesson');
  const hasBlock = await js(`(() => { const b = document.querySelector('.blk'); if (!b) return false; b.click(); return true; })()`);
  note(hasBlock, '課表上出現這堂課並可點開'); await sleep(800);

  // 4 Android 返回鍵:面板開著時按返回,應該只關掉面板,App 還在
  await pressBack(); await sleep(1500);
  const afterBack = await js(`JSON.stringify({ sheet: !!document.querySelector('.sheet-layer'), hash: location.hash })`).catch(() => 'App 已離開');
  note(afterBack.includes('"sheet":false') && topActivity().startsWith(PKG), '返回鍵先關掉面板,不會直接離開 App', `${afterBack} ${topActivity()}`);
  shot('07-after-back');

  // 4b 返回鍵:學生檔案頁 → 學生列表 → 課表首頁
  await js(`location.hash = '#/student/' + JSON.parse(localStorage.getItem('lesson-notebook/v1')).students[0].id`); await sleep(800);
  await pressBack(); await sleep(1200);
  const h1 = await js('location.hash').catch(() => 'App 已離開');
  await pressBack(); await sleep(1200);
  const h2 = await js('location.hash').catch(() => 'App 已離開');
  note(h1 === '#/students' && h2 === '#/week', '返回鍵從學生檔案一層一層回到課表', `${h1} → ${h2}`);

  // 5 統計頁
  await js(`location.hash = '#/stats'`); await sleep(800); shot('08-stats');

  // 6 匯出備份:應該跳出系統的分享選單
  await js(`location.hash = '#/settings'`); await sleep(800); shot('09-settings');
  const hasInstallTips = await js(`document.body.textContent.includes('加到手機主畫面')`);
  note(!hasInstallTips, '設定頁沒有「加到手機主畫面」說明');
  note(await clickText('匯出備份檔'), '點擊匯出備份檔'); await sleep(4000);
  shot('10-export-share');
  const top = topActivity();
  note(!top.startsWith(PKG), '跳出系統分享選單', top);
  await clearSystemDialogs(); shot('10b-export-share');
  const cache = sh(`adb shell run-as ${PKG} ls cache`).trim().split(/\s+/).join(' ');
  note(/教課紀錄備份-.*\.json/.test(cache), '備份檔有寫出來', cache);
  await pressBack(); await sleep(1500);
  note(topActivity().startsWith(PKG), '關掉分享選單後回到 App', topActivity());

  // 7 完全關掉 App 再開:資料還在
  sh(`adb shell am force-stop ${PKG}`); await sleep(1000);
  sh(`adb shell am start -W -n ${PKG}/.MainActivity`); await sleep(6000);
  await connect(); await sleep(1500);
  const kept = await js(`(() => { const s = JSON.parse(localStorage.getItem('lesson-notebook/v1') || '{}'); return (s.students || []).length + ' 位學生 / ' + (s.slots || []).length + ' 個固定時段'; })()`);
  note(kept.startsWith('1 位學生 / 1 個'), '關掉再開,資料還在', kept);
  shot('11-after-restart');

  // 8 在首頁按返回鍵:離開 App
  await pressBack(); await sleep(2500);
  note(!topActivity().startsWith(PKG), '在首頁按返回鍵會離開 App', topActivity());

  // 9 桌面上的圖示
  await clearSystemDialogs();
  sh('adb shell input keyevent KEYCODE_HOME'); await sleep(2000); shot('12-home-screen');
  sh('adb shell input swipe 540 1900 540 500 300'); await sleep(3000); shot('13-app-drawer');
}

try {
  await main();
} catch (err) {
  note(false, '測試中斷', String(err?.message || err));
  try { shot('99-error'); } catch { /* 模擬器沒回應 */ }
}
ws?.close();
writeFileSync(`${OUT}/results.txt`, results.join('\n') + '\n');
process.exit(0);
