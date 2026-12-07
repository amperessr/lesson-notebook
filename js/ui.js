// 畫面小工具:建立元素、底部面板、確認視窗、提示訊息。

export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') {
      for (const [p, val] of Object.entries(v)) {
        if (p.startsWith('--')) el.style.setProperty(p, val);
        else el.style[p] = val;
      }
    } else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k in el && !k.includes('-')) {
      try { el[k] = v; } catch { el.setAttribute(k, v); }
    } else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

const ICONS = {
  week: '<path d="M4 6.5h16M4 6.5v12a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-12M8 4v4M16 4v4M4 11h16M9.3 11v8.5M14.7 11v8.5"/>',
  students: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3 19.5c.6-3.4 3-5.2 6-5.2s5.4 1.8 6 5.2M16 5.6a3 3 0 0 1 0 5.8M17.5 14.6c2 .6 3.2 2.3 3.6 4.9"/>',
  stats: '<path d="M4 20h16M7 20v-6M12 20V5M17 20v-9"/>',
  settings: '<path d="M5 7h9M18 7h1M5 17h1M10 17h9"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  back: '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
  prev: '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
  next: '<path d="M9.5 5.5 16 12l-6.5 6.5"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
};

export function icon(name) {
  return h('span', {
    class: 'icon',
    'aria-hidden': 'true',
    html: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`,
  });
}

export const money = (n) => `$${Math.round(Number(n) || 0).toLocaleString('zh-TW')}`;

export function debounce(fn, ms) {
  let t;
  const wrapped = (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
  wrapped.flush = (...a) => { clearTimeout(t); fn(...a); };
  return wrapped;
}

/** 讓外部(app.js)註冊重畫函式,畫面內部狀態改變時呼叫 */
export const bus = { render: () => {} };

export function navigate(hash) {
  if (location.hash === hash) bus.render();
  else location.hash = hash;
}

// ---------- 提示訊息 ----------

let toastTimer;
export function toast(msg) {
  let el = document.querySelector('.toast');
  if (!el) {
    el = h('div', { class: 'toast', role: 'status', 'aria-live': 'polite' });
    document.body.append(el);
  }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

// ---------- 確認視窗 ----------

export function confirmDialog({ title, body, okLabel = '確定', cancelLabel = '取消', danger = false }) {
  return new Promise((resolve) => {
    const done = (v) => { layer.remove(); resolve(v); };
    const layer = h('div', { class: 'dialog-layer' },
      h('div', { class: 'dialog-backdrop', onclick: () => done(false) }),
      h('div', { class: 'dialog', role: 'alertdialog', 'aria-modal': 'true', 'aria-label': title },
        h('h3', {}, title),
        body && h('p', {}, body),
        h('div', { class: 'dialog-actions' },
          h('button', { class: 'btn ghost', type: 'button', onclick: () => done(false) }, cancelLabel),
          h('button', { class: `btn ${danger ? 'danger' : 'primary'}`, type: 'button', onclick: () => done(true) }, okLabel),
        ),
      ),
    );
    document.body.append(layer);
  });
}

// ---------- 底部面板 ----------
// 開啟時會多推一筆瀏覽紀錄,讓 Android 的返回鍵是「關閉面板」而不是離開頁面。

let sheetEl = null;
let onPopped = null;

function dismiss(el) {
  el.classList.remove('open');
  setTimeout(() => el.remove(), 280);
}

export function openSheet(title, build) {
  const replacing = !!sheetEl;
  if (replacing) dismiss(sheetEl);
  const body = h('div', { class: 'sheet-body' });
  const el = h('div', { class: 'sheet-layer' },
    h('div', { class: 'sheet-backdrop', onclick: () => closeSheet() }),
    h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('header', { class: 'sheet-head' },
        h('h2', {}, title),
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': '關閉', onclick: () => closeSheet() }, icon('close')),
      ),
      body,
    ),
  );
  sheetEl = el;
  body.append(build(() => closeSheet()));
  document.body.append(el);
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('open')));
  if (!replacing) history.pushState({ sheet: true }, '');
}

/** 關閉面板;回傳的 Promise 會在瀏覽紀錄退回後才完成,之後才能安全換頁 */
export function closeSheet() {
  if (!sheetEl) return Promise.resolve();
  dismiss(sheetEl);
  sheetEl = null;
  if (!history.state?.sheet) return Promise.resolve();
  return new Promise((resolve) => {
    onPopped = resolve;
    history.back();
    setTimeout(() => { if (onPopped === resolve) { onPopped = null; resolve(); } }, 400);
  });
}

window.addEventListener('popstate', () => {
  if (sheetEl) { dismiss(sheetEl); sheetEl = null; }
  if (onPopped) { const fn = onPopped; onPopped = null; fn(); }
});

// ---------- 表單元件 ----------

export function field(label, control, hint) {
  return h('label', { class: 'field' },
    h('span', { class: 'field-label' }, label),
    control,
    hint && h('span', { class: 'field-hint' }, hint),
  );
}

/** 把 input 綁到物件的某個欄位 */
export const bind = (obj, key) => ({ value: obj[key] ?? '', oninput: (e) => { obj[key] = e.target.value; } });

/** 分段選擇;toggle 為 true 時,再點一次已選的項目會取消選取 */
export function seg(options, value, onChange, { toggle = false } = {}) {
  const el = h('div', { class: 'seg', role: 'group' });
  const draw = () => {
    el.replaceChildren(...options.map((o) => h('button', {
      type: 'button',
      class: `seg-btn${o.value === value ? ' on' : ''}${o.tone ? ` tone-${o.tone}` : ''}`,
      'aria-pressed': String(o.value === value),
      onclick: () => {
        value = toggle && value === o.value ? null : o.value;
        onChange(value);
        draw();
      },
    }, o.label)));
  };
  draw();
  return el;
}

/** 文字框隨內容自動長高 */
export function autosize(ta) {
  const fit = () => { ta.style.height = 'auto'; ta.style.height = `${ta.scrollHeight + 2}px`; };
  ta.addEventListener('input', fit);
  requestAnimationFrame(() => requestAnimationFrame(fit));
  return ta;
}
