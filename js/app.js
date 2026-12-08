// 進入點:分頁切換、重畫、離線支援。

import { h, icon, bus } from './ui.js';
import { subscribe } from './store.js';
import { weekView } from './views/week.js';
import { studentsView, studentView } from './views/students.js';
import { statsView } from './views/stats.js';
import { settingsView } from './views/settings.js';

const main = document.getElementById('main');
const tabs = document.getElementById('tabs');

const TABS = [
  ['week', '課表'],
  ['students', '學生'],
  ['stats', '統計'],
  ['settings', '設定'],
];

function route() {
  const [name = '', arg] = location.hash.replace(/^#\/?/, '').split('/');
  return { name: name || 'week', arg };
}

let lastKey = '';

function render() {
  const r = route();
  const key = `${r.name}/${r.arg || ''}`;
  const same = key === lastKey;
  const keep = same
    ? { main: main.scrollTop, cal: main.querySelector('.cal-scroll')?.scrollTop }
    : null;

  let view;
  switch (r.name) {
    case 'students': view = studentsView(); break;
    case 'student': view = studentView(r.arg); break;
    case 'stats': view = statsView(); break;
    case 'settings': view = settingsView(); break;
    default: view = weekView();
  }
  if (!same) view.classList.add('enter');
  main.replaceChildren(view);

  if (keep) {
    main.scrollTop = keep.main;
    const cal = main.querySelector('.cal-scroll');
    if (cal && keep.cal != null) cal.scrollTop = keep.cal;
  } else {
    main.scrollTop = 0;
  }
  lastKey = key;

  const activeTab = r.name === 'student' ? 'students' : (TABS.some(([n]) => n === r.name) ? r.name : 'week');
  tabs.replaceChildren(...TABS.map(([name, label]) => h('a', {
    href: `#/${name}`,
    class: `tab${name === activeTab ? ' on' : ''}`,
    'aria-label': label,
    'aria-current': name === activeTab ? 'page' : null,
  }, icon(name), h('span', {}, label))));
}

bus.render = render;
window.addEventListener('hashchange', render);
subscribe(render);
render();

// 回到 App 時更新「今天」與現在時間線
// (正在打字時不重畫,避免游標與尚未存檔的文字被蓋掉)
const typing = () => main.contains(document.activeElement) && /^(TEXTAREA|INPUT|SELECT)$/.test(document.activeElement.tagName);
document.addEventListener('visibilitychange', () => { if (!document.hidden && !typing()) render(); });
setInterval(() => { if (!document.hidden && route().name === 'week' && !document.querySelector('.sheet-layer')) render(); }, 5 * 60 * 1000);

// 安裝版(Android App)的檔案本來就在手機裡,不需要離線快取
const native = !!window.Capacitor?.isNativePlatform?.();

if (!native && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

if (native) {
  // Android 的返回鍵:有上一頁(或開著的面板)就返回,否則離開 App
  const App = window.Capacitor.Plugins?.App;
  App?.addListener?.('backButton', ({ canGoBack }) => {
    if (canGoBack) history.back();
    else App.exitApp();
  });
}
// 請瀏覽器盡量不要自動清掉這個網站的資料
navigator.storage?.persist?.().catch(() => {});
