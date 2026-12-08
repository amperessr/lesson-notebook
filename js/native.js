// 安裝版(Android / iOS App)才有的功能。網頁版裡 native 是 false,plugin() 回傳 null。
// 安裝版的 index.html 會多載入一支 capacitor.js(由 tools/build-www.mjs 放進去)。

export const native = !!window.Capacitor?.isNativePlatform?.();

/** 取得原生外掛,例如 plugin('App')、plugin('Share') */
export function plugin(name) {
  if (!native) return null;
  return window.Capacitor.Plugins?.[name] ?? window.capacitorExports?.registerPlugin?.(name) ?? null;
}
