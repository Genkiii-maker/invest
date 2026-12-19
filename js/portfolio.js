/*
 * 口座・資産計算・仮想売買ロジック
 * 画面表示のコードは置かず、取引ルールをこのファイルにまとめます。
 */
window.JStock = window.JStock || {};
window.JStock.Portfolio = (() => {
  const { LOT_SIZE } = window.JStock.Config;

  function createAccount(initialCash) {
    const state = {
      initialCash,
      cash: initialCash,
      holdings: {},
      history: [],
      snapshots: [],
      createdAt: new Date().toISOString()
    };
    recordSnapshot(state, true);
    return state;
  }

  function getStock(code) {
    return window.JStock.Config.SAMPLE_QUOTES.find(item => item.code === code) || null;
  }

  function getHoldingsValue(state) {
    return Object.entries(state?.holdings || {}).reduce((sum, [code, holding]) => {
      const stock = getStock(code);
      return stock ? sum + stock.price * holding.qty : sum;
    }, 0);
  }

  function getUnrealizedPnl(state) {
    return Object.entries(state?.holdings || {}).reduce((sum, [code, holding]) => {
      const stock = getStock(code);
      return stock ? sum + (stock.price - holding.averagePrice) * holding.qty : sum;
    }, 0);
  }

  function getSummary(state) {
    if (!state) return null;
    const equityValue = getHoldingsValue(state);
    const totalAssets = state.cash + equityValue;
    const unrealizedPnl = getUnrealizedPnl(state);
    return {
      cash: state.cash,
      equityValue,
      totalAssets,
      unrealizedPnl,
      returnRate: state.initialCash > 0 ? (totalAssets / state.initialCash - 1) * 100 : 0
    };
  }

  // 取引後は毎回記録。通常起動時は、その日の記録がなければ追加する。
  function recordSnapshot(state, force = false) {
    if (!state) return false;
    if (!Array.isArray(state.snapshots)) state.snapshots = [];

    const now = new Date();
    const today = now.toLocaleDateString("sv-SE");
    const last = state.snapshots[state.snapshots.length - 1];
    if (!force && last && new Date(last.date).toLocaleDateString("sv-SE") === today) {
      return false;
    }

    const summary = getSummary(state);
    state.snapshots.push({
      date: now.toISOString(),
      cash: summary.cash,
      equityValue: summary.equityValue,
      totalAssets: summary.totalAssets
    });

    // LocalStorageを肥大化させないため、古い記録は最大5,000件まで保持。
    if (state.snapshots.length > 5000) {
      state.snapshots = state.snapshots.slice(-5000);
    }
    return true;
  }

  function validateOrder(state, { code, side, qty }) {
    const stock = getStock(code);
    if (!state) return { ok: false, message: "先に口座設定で初期資金を設定してください。" };
    if (!stock) return { ok: false, message: "銘柄が見つかりません。" };
    if (!Number.isInteger(qty) || qty < LOT_SIZE || qty % LOT_SIZE !== 0) {
      return { ok: false, message: `株数は${LOT_SIZE}株単位で入力してください。` };
    }

    const amount = stock.price * qty;
    const holding = state.holdings[code] || { qty: 0, averagePrice: 0 };
    if (side === "buy" && amount > state.cash) {
      return { ok: false, message: "現金残高が不足しています。" };
    }
    if (side === "sell" && holding.qty < qty) {
      return { ok: false, message: "保有株数が不足しています。" };
    }
    if (side !== "buy" && side !== "sell") {
      return { ok: false, message: "売買区分が正しくありません。" };
    }
    return { ok: true, stock, amount, holding };
  }

  function executeOrder(state, { code, side, qty }) {
    const validation = validateOrder(state, { code, side, qty });
    if (!validation.ok) throw new Error(validation.message);

    const { stock, amount, holding } = validation;
    let realizedPnl = 0;

    if (side === "buy") {
      state.cash -= amount;
      const nextQty = holding.qty + qty;
      holding.averagePrice = ((holding.averagePrice * holding.qty) + amount) / nextQty;
      holding.qty = nextQty;
      state.holdings[code] = holding;
    } else {
      realizedPnl = (stock.price - holding.averagePrice) * qty;
      state.cash += amount;
      holding.qty -= qty;
      if (holding.qty === 0) delete state.holdings[code];
      else state.holdings[code] = holding;
    }

    state.history.push({
      id: createTransactionId(),
      code,
      name: stock.name,
      side,
      qty,
      price: stock.price,
      amount,
      realizedPnl,
      date: new Date().toISOString()
    });
    recordSnapshot(state, true);
    return state;
  }

  function createTransactionId() {
    return `tx-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }

  return {
    createAccount,
    getStock,
    getSummary,
    validateOrder,
    executeOrder,
    recordSnapshot
  };
})();
