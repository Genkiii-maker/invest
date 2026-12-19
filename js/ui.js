/*
 * 画面表示担当
 * HTML要素の更新、タブ、モーダル、通知をまとめます。
 */
window.JStock = window.JStock || {};
window.JStock.UI = (() => {
  let modalAction = null;
  let toastTimer = null;
  const $ = id => document.getElementById(id);
  const yen = value => `¥${Math.round(value).toLocaleString("ja-JP")}`;
  const quotePrice = value => `¥${Number(value).toLocaleString("ja-JP", {
    minimumFractionDigits: Number.isInteger(Number(value)) ? 0 : 1,
    maximumFractionDigits: 2
  })}`;
  const percent = value => `${value >= 0 ? "+" : ""}${value.toFixed(2)}%`;

  function showToast(message) {
    const element = $("toast");
    element.textContent = message;
    element.style.display = "block";
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => { element.style.display = "none"; }, 2500);
  }

  function showModal({ title, message, confirmLabel = "確定", onConfirm }) {
    modalAction = onConfirm;
    $("modalTitle").textContent = title;
    $("modalText").textContent = message;
    $("confirmModal").textContent = confirmLabel;
    $("modal").classList.add("show");
    $("confirmModal").focus();
  }

  function closeModal() {
    $("modal").classList.remove("show");
    modalAction = null;
  }

  function confirmModal() {
    const action = modalAction;
    closeModal();
    if (typeof action === "function") action();
  }

  function switchTab(tabName) {
    document.querySelectorAll(".tab").forEach(button => {
      button.classList.toggle("active", button.dataset.tab === tabName);
    });
    document.querySelectorAll(".tabpage").forEach(page => { page.hidden = page.id !== tabName; });
  }

  function renderMarket() {
    const stocks = window.JStock.Market.getStocks();
    const previousOrderCode = $("orderStock").value;
    $("stocks").innerHTML = stocks.map(stock => `
      <tr>
        <td><div class="stock-name">${stock.name}</div><div class="stock-code">${stock.code}</div></td>
        <td>${quotePrice(stock.price)}</td>
        <td class="${stock.change >= 0 ? "positive" : "negative"}">
          ${stock.change >= 0 ? "+" : "−"}${quotePrice(Math.abs(stock.change))}
          <div class="stock-code">${percent(stock.changePercent)}</div>
        </td>
        <td><button class="btn-small btn-secondary" data-select-stock="${stock.code}">注文</button></td>
      </tr>
    `).join("");

    $("orderStock").innerHTML = stocks.map(stock =>
      `<option value="${stock.code}">${stock.name} (${stock.code})</option>`
    ).join("");
    if (stocks.some(stock => stock.code === previousOrderCode)) $("orderStock").value = previousOrderCode;
    const updatedAt = window.JStock.Market.getUpdatedAt();
    if ($("marketStatus")) {
      const label = updatedAt ? new Date(updatedAt).toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "—";
      $("marketStatus").textContent = `疑似市場 稼働中 · 最終更新 ${label}`;
    }
    updateEstimate();
  }

  function renderDashboard(state) {
    if (!state) {
      $("total").textContent = "未設定";
      $("cash").textContent = "—";
      $("equity").textContent = "—";
      $("pnl").textContent = "—";
      $("pnl").className = "metric";
      $("return").textContent = "口座を作成してください";
      $("pnlPct").textContent = "保有銘柄の含み損益";
      return;
    }
    const summary = window.JStock.Portfolio.getSummary(state);
    $("total").textContent = yen(summary.totalAssets);
    $("cash").textContent = yen(summary.cash);
    $("equity").textContent = yen(summary.equityValue);
    $("pnl").textContent = `${summary.unrealizedPnl >= 0 ? "+" : "−"}${yen(Math.abs(summary.unrealizedPnl))}`;
    $("pnl").className = `metric ${summary.unrealizedPnl >= 0 ? "positive" : "negative"}`;
    $("return").textContent = `初期資金比 ${percent(summary.returnRate)}`;
    $("pnlPct").textContent = "保有銘柄の含み損益";
  }

  function renderHoldings(state) {
    if (!state) {
      $("holdingsRows").innerHTML = '<tr><td colspan="5" class="empty">口座を作成してください</td></tr>';
      return;
    }
    const rows = Object.entries(state.holdings)
      .filter(([, holding]) => holding.qty > 0)
      .map(([code, holding]) => {
        const stock = window.JStock.Portfolio.getStock(code);
        if (!stock) return "";
        const value = stock.price * holding.qty;
        const pnl = (stock.price - holding.averagePrice) * holding.qty;
        return `<tr>
          <td><b>${stock.name}</b><div class="stock-code">${code}</div></td>
          <td>${holding.qty.toLocaleString("ja-JP")}株</td>
          <td>${yen(holding.averagePrice)}</td>
          <td>${yen(value)}</td>
          <td class="${pnl >= 0 ? "positive" : "negative"}">${pnl >= 0 ? "+" : "−"}${yen(Math.abs(pnl))}</td>
        </tr>`;
      });
    $("holdingsRows").innerHTML = rows.join("") || '<tr><td colspan="5" class="empty">保有銘柄はありません</td></tr>';
  }

  function renderHistory(state) {
    if (!state || state.history.length === 0) {
      $("historyRows").innerHTML = '<tr><td colspan="6" class="empty">取引履歴はありません</td></tr>';
      return;
    }
    $("historyRows").innerHTML = state.history.slice().reverse().map(item => `
      <tr>
        <td>${new Date(item.date).toLocaleString("ja-JP", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })}</td>
        <td>${item.name}<div class="stock-code">${item.code}</div></td>
        <td class="${item.side === "buy" ? "positive" : "negative"}">${item.side === "buy" ? "買い" : "売り"}</td>
        <td>${item.qty.toLocaleString("ja-JP")}株</td>
        <td>${yen(item.price)}</td>
        <td>${yen(item.amount ?? item.price * item.qty)}</td>
      </tr>
    `).join("");
  }

  function updateEstimate() {
    const code = $("orderStock").value || window.JStock.Config.SAMPLE_QUOTES[0].code;
    const qty = Number($("qty").value) || 0;
    const stock = window.JStock.Portfolio.getStock(code);
    if (!stock) return;
    $("orderPrice").textContent = quotePrice(stock.price);
    $("orderEstimate").textContent = `概算金額：${yen(stock.price * qty)}（手数料未設定）`;
  }

  function renderAccountSettings(state) {
    const input = $("initialCash");
    const button = $("saveInitial");
    const status = $("accountStatus");
    if (state) {
      input.value = state.initialCash;
      input.disabled = true;
      button.disabled = true;
      button.textContent = "口座作成済み";
      status.textContent = "口座は作成済みです。リセットすると初期資金に戻ります。";
    } else {
      input.disabled = false;
      button.disabled = false;
      button.textContent = "口座を作成";
      status.textContent = "初期資金を入力して口座を作成してください。";
    }
  }

  function render(state) {
    renderDashboard(state);
    renderHoldings(state);
    renderHistory(state);
    renderAccountSettings(state);
    updateEstimate();
  }

  return { showToast, showModal, closeModal, confirmModal, switchTab, renderMarket, render, updateEstimate };
})();
