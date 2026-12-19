/*
 * 口座・資産計算・仮想売買ロジック
 * 画面表示のコードは置かず、取引ルールをこのファイルにまとめます。
 */
window.JStock = window.JStock || {};
window.JStock.Portfolio = (() => {
  const { LOT_SIZE } = window.JStock.Config;

  function createAccount(initialCash) {
    return {
      initialCash,
      cash: initialCash,
      holdings: {},
      history: [],
      createdAt: new Date().toISOString()
    };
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
    executeOrder
  };
})();
