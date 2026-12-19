/*
 * 保存・読み込み担当
 * 現在はLocalStorageを使用。将来DBへ移行するときは主にこのファイルを変更します。
 */
window.JStock = window.JStock || {};
window.JStock.Storage = (() => {
  const { STORAGE_KEY } = window.JStock.Config;

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (!saved || !Number.isFinite(saved.initialCash) || !Number.isFinite(saved.cash)) return null;
      if (!saved.holdings || typeof saved.holdings !== "object") return null;
      if (!Array.isArray(saved.history)) saved.history = [];
      return saved;
    } catch (error) {
      console.warn("口座データを読み込めませんでした。", error);
      return null;
    }
  }

  function save(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (error) {
      console.error("口座データを保存できませんでした。", error);
      return false;
    }
  }

  function clear() {
    localStorage.removeItem(STORAGE_KEY);
  }

  return { load, save, clear };
})();
