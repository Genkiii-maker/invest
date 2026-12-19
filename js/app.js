/*
 * アプリ全体のイベント制御
 * 各機能をつなぎ、ユーザー操作に応じて状態を更新します。
 */
window.JStock = window.JStock || {};

(() => {
  const { Config, Storage, Portfolio, UI, Chart, Performance } = window.JStock;
  let account = Storage.load();

  // 既存口座にもスナップショット機能を追加し、今日の初回アクセスを記録する。
  if (account && Portfolio.recordSnapshot(account)) Storage.save(account);

  function persistAndRender() {
    if (!Storage.save(account)) {
      UI.showToast("保存できませんでした。ブラウザの保存容量を確認してください。");
      return;
    }
    UI.render(account);
    Performance.update(account);
  }

  function handleAccountCreation() {
    if (account) return;
    const initialCash = Number(document.getElementById("initialCash").value);
    if (!Number.isSafeInteger(initialCash) || initialCash < Config.MIN_INITIAL_CASH) {
      UI.showToast(`初期資金は${Config.MIN_INITIAL_CASH.toLocaleString("ja-JP")}円以上の整数で入力してください。`);
      return;
    }
    account = Portfolio.createAccount(initialCash);
    persistAndRender();
    UI.showToast("口座を作成しました。");
  }

  function handleOrderRequest() {
    if (!account) {
      UI.showToast("先に口座設定で初期資金を設定してください。");
      UI.switchTab("settings");
      return;
    }

    const order = {
      code: document.getElementById("orderStock").value,
      side: document.getElementById("side").value,
      qty: Number(document.getElementById("qty").value)
    };
    const validation = Portfolio.validateOrder(account, order);
    if (!validation.ok) { UI.showToast(validation.message); return; }

    const sideLabel = order.side === "buy" ? "買い" : "売り";
    UI.showModal({
      title: "注文確認",
      message: `${validation.stock.name}（${order.code}）を${sideLabel}ます。\n${order.qty.toLocaleString("ja-JP")}株 × ${validation.stock.price.toLocaleString("ja-JP")}円 = ${validation.amount.toLocaleString("ja-JP")}円\n初期版では表示中のサンプル価格で仮想約定します。`,
      confirmLabel: "注文を確定",
      onConfirm: () => {
        try {
          account = Portfolio.executeOrder(account, order);
          persistAndRender();
          UI.showToast("仮想取引が完了しました。");
        } catch (error) {
          UI.showToast(error.message || "注文を処理できませんでした。");
        }
      }
    });
  }

  function handleResetRequest() {
    if (!account) { UI.showToast("口座がまだ作成されていません。"); return; }
    UI.showModal({
      title: "資産リセット確認",
      message: `現金残高・保有株・取引履歴がすべて消去され、初期資金${account.initialCash.toLocaleString("ja-JP")}円の状態に戻ります。この操作は取り消せません。`,
      confirmLabel: "リセットする",
      onConfirm: () => {
        account = Portfolio.createAccount(account.initialCash);
        persistAndRender();
        UI.showToast("口座をリセットしました。");
      }
    });
  }

  function bindEvents() {
    document.querySelectorAll(".tab").forEach(button => {
      button.addEventListener("click", () => {
        UI.switchTab(button.dataset.tab);
        if (button.dataset.tab === "market") Chart.render();
        if (button.dataset.tab === "performance") Performance.render();
      });
    });
    document.getElementById("stocks").addEventListener("click", event => {
      const button = event.target.closest("[data-select-stock]");
      if (!button) return;
      document.getElementById("orderStock").value = button.dataset.selectStock;
      UI.switchTab("market");
      UI.updateEstimate();
      document.getElementById("orderStock").focus();
    });
    document.getElementById("orderStock").addEventListener("change", UI.updateEstimate);
    document.getElementById("qty").addEventListener("input", UI.updateEstimate);
    document.getElementById("saveInitial").addEventListener("click", handleAccountCreation);
    document.getElementById("submitOrder").addEventListener("click", handleOrderRequest);
    document.getElementById("resetBtn").addEventListener("click", handleResetRequest);
    document.getElementById("confirmModal").addEventListener("click", UI.confirmModal);
    document.getElementById("cancelModal").addEventListener("click", UI.closeModal);
    document.getElementById("modal").addEventListener("click", event => {
      if (event.target.id === "modal") UI.closeModal();
    });
    document.addEventListener("keydown", event => { if (event.key === "Escape") UI.closeModal(); });
  }

  function start() {
    UI.renderMarket();
    Chart.init();
    Performance.init();
    Performance.update(account);
    bindEvents();
    UI.render(account);
  }
  start();
})();
