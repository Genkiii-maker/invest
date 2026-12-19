/*
 * 疑似市場エンジン v0.5
 * 5秒ごとに架空の値動きを発生させ、現在価格をLocalStorageへ保存します。
 * 実際の市場価格や実際の取引所の値動きを再現するものではありません。
 */
window.JStock = window.JStock || {};
window.JStock.Market = (() => {
  const Config = window.JStock.Config;
  let state = null;

  const localDateKey = (date = new Date()) => date.toLocaleDateString("sv-SE");

  function randomNormal() {
    // Box-Muller法。極端な値動きになりにくい正規分布に近い乱数を作ります。
    let u = 0;
    let v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  function tickSize(price) {
    if (price < 300) return 0.1;
    if (price < 3000) return 1;
    if (price < 10000) return 5;
    if (price < 30000) return 10;
    return 10;
  }

  function roundToTick(price) {
    const unit = tickSize(price);
    return Math.max(unit, Math.round(price / unit) * unit);
  }

  function volatilityFor(code) {
    // 銘柄コードから0.7〜1.6程度の固定係数を作り、銘柄ごとに動き方を変えます。
    let hash = 0;
    for (const char of code) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
    return 0.7 + (hash % 90) / 100;
  }

  function createInitialState() {
    const now = new Date();
    const quotes = {};
    Config.SAMPLE_QUOTES.forEach(stock => {
      const price = Number(stock.price);
      quotes[stock.code] = {
        price,
        previousClose: Math.max(0.1, price - Number(stock.change || 0)),
        sessionOpen: price,
        sessionHigh: price,
        sessionLow: price,
        updatedAt: now.toISOString()
      };
    });
    return { date: localDateKey(now), quotes };
  }

  function isValidState(saved) {
    if (!saved || typeof saved !== "object" || !saved.quotes || typeof saved.quotes !== "object") return false;
    return Config.SAMPLE_QUOTES.every(stock => {
      const quote = saved.quotes[stock.code];
      return quote && [quote.price, quote.previousClose, quote.sessionOpen, quote.sessionHigh, quote.sessionLow]
        .every(Number.isFinite) && quote.price > 0;
    });
  }

  function save() {
    try {
      localStorage.setItem(Config.MARKET_STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (error) {
      console.warn("疑似市場の価格を保存できませんでした。", error);
      return false;
    }
  }

  function init() {
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(Config.MARKET_STORAGE_KEY));
    } catch (error) {
      console.warn("疑似市場データを読み込めませんでした。", error);
    }

    state = isValidState(saved) ? saved : createInitialState();
    const today = localDateKey();
    if (state.date !== today) {
      Config.SAMPLE_QUOTES.forEach(stock => {
        const quote = state.quotes[stock.code];
        quote.previousClose = quote.price;
        quote.sessionOpen = quote.price;
        quote.sessionHigh = quote.price;
        quote.sessionLow = quote.price;
        quote.updatedAt = new Date().toISOString();
      });
      state.date = today;
    }
    save();
  }

  function getQuote(code) {
    const stock = Config.SAMPLE_QUOTES.find(item => item.code === code);
    const quote = state?.quotes?.[code];
    if (!stock || !quote) return stock ? { ...stock } : null;
    const change = quote.price - quote.previousClose;
    const changePercent = quote.previousClose > 0 ? change / quote.previousClose * 100 : 0;
    return {
      ...stock,
      basePrice: stock.price,
      price: quote.price,
      previousClose: quote.previousClose,
      change,
      changePercent,
      sessionOpen: quote.sessionOpen,
      sessionHigh: quote.sessionHigh,
      sessionLow: quote.sessionLow,
      updatedAt: quote.updatedAt
    };
  }

  function getStocks() {
    return Config.SAMPLE_QUOTES.map(stock => getQuote(stock.code));
  }

  function tick() {
    if (!state) init();
    const today = localDateKey();
    if (state.date !== today) {
      // 日付が変わったら、直前の価格を新しい日の前日終値として扱います。
      Config.SAMPLE_QUOTES.forEach(stock => {
        const quote = state.quotes[stock.code];
        quote.previousClose = quote.price;
        quote.sessionOpen = quote.price;
        quote.sessionHigh = quote.price;
        quote.sessionLow = quote.price;
      });
      state.date = today;
    }
    const now = new Date().toISOString();
    Config.SAMPLE_QUOTES.forEach(stock => {
      const quote = state.quotes[stock.code];
      const multiplier = volatilityFor(stock.code);
      // 1回の更新での変動幅を抑え、価格が急に飛びすぎないようにします。
      const movement = Math.max(-0.0035, Math.min(0.0035, randomNormal() * 0.00085 * multiplier));
      const nextPrice = roundToTick(Math.max(tickSize(quote.price), quote.price * (1 + movement)));
      quote.price = nextPrice;
      quote.sessionHigh = Math.max(quote.sessionHigh, nextPrice);
      quote.sessionLow = Math.min(quote.sessionLow, nextPrice);
      quote.updatedAt = now;
    });
    save();
    return getStocks();
  }

  function getUpdatedAt() {
    if (!state) return null;
    const dates = Object.values(state.quotes).map(quote => quote.updatedAt).filter(Boolean);
    return dates.length ? dates[0] : null;
  }

  return { init, tick, getQuote, getStocks, getUpdatedAt };
})();
