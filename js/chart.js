/*
 * 株価チャート担当
 * 過去部分は架空の参考データ、右端のローソク足は疑似市場の現在セッションを表示します。
 */
window.JStock = window.JStock || {};
window.JStock.Chart = (() => {
  const $ = id => document.getElementById(id);
  const RANGES = {
    "1D": { label: "1日", count: 24, volatility: 0.0020 },
    "1W": { label: "1週", count: 25, volatility: 0.0045 },
    "1M": { label: "1か月", count: 30, volatility: 0.0080 },
    "3M": { label: "3か月", count: 48, volatility: 0.0120 },
    "1Y": { label: "1年", count: 52, volatility: 0.0200 }
  };
  let selectedCode = null;
  let selectedRange = "1M";
  let candles = [];

  function formatPrice(value) {
    const number = Number(value);
    return `¥${number.toLocaleString("ja-JP", {
      minimumFractionDigits: Number.isInteger(number) ? 0 : 1,
      maximumFractionDigits: 2
    })}`;
  }

  function createRandom(seedText) {
    let seed = 2166136261;
    for (let i = 0; i < seedText.length; i += 1) {
      seed ^= seedText.charCodeAt(i);
      seed = Math.imul(seed, 16777619);
    }
    return () => {
      seed += 0x6D2B79F5;
      let value = seed;
      value = Math.imul(value ^ (value >>> 15), value | 1);
      value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
      return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeCandles(stock, rangeKey) {
    const range = RANGES[rangeKey];
    const random = createRandom(`${stock.code}-${rangeKey}`);
    const result = [];
    const anchor = stock.sessionOpen || stock.basePrice || stock.price;
    let previousClose = anchor * (1 - range.volatility * range.count * 0.06);

    // 左側の過去部分は、動作確認用に固定生成した架空データです。
    for (let index = 0; index < range.count - 1; index += 1) {
      const open = previousClose;
      const wave = Math.sin((index / range.count) * Math.PI * 3) * range.volatility * 0.35;
      const movement = (random() - 0.5) * range.volatility * 2.4 + wave;
      const close = open * (1 + movement);
      const high = Math.max(open, close) * (1 + random() * range.volatility * 0.75);
      const low = Math.min(open, close) * (1 - random() * range.volatility * 0.75);
      result.push({ open, high, low, close });
      previousClose = close;
    }

    const scale = anchor / previousClose;
    const historical = result.map(candle => ({
      open: candle.open * scale,
      high: candle.high * scale,
      low: candle.low * scale,
      close: candle.close * scale
    }));

    // 右端は疑似市場の現在価格・当日高値・当日安値に連動します。
    historical.push({
      open: stock.sessionOpen || anchor,
      high: Math.max(stock.sessionHigh || stock.price, stock.sessionOpen || anchor, stock.price),
      low: Math.min(stock.sessionLow || stock.price, stock.sessionOpen || anchor, stock.price),
      close: stock.price
    });
    return historical;
  }

  function labelAt(index, rangeKey, count) {
    if (rangeKey === "1D") {
      const totalMinutes = 9 * 60 + index * 15;
      return `${Math.floor(totalMinutes / 60)}:${String(totalMinutes % 60).padStart(2, "0")}`;
    }
    if (rangeKey === "1W") return ["月", "火", "水", "木", "金"][Math.floor(index / 5)] || "金";
    if (rangeKey === "1M") return `${Math.min(30, Math.round((index / (count - 1)) * 29) + 1)}日`;
    if (rangeKey === "3M") return `週${index + 1}`;
    return `${Math.min(12, Math.floor((index / count) * 12) + 1)}月`;
  }

  function axisPrice(value) { return `¥${Math.round(value).toLocaleString("ja-JP")}`; }

  function movingAverage(values, endIndex, windowSize) {
    if (endIndex + 1 < windowSize) return null;
    let total = 0;
    for (let index = endIndex - windowSize + 1; index <= endIndex; index += 1) total += values[index].close;
    return total / windowSize;
  }

  function drawChart() {
    const canvas = $("stockChart");
    if (!canvas) return;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height || !candles.length) return;

    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    const context = canvas.getContext("2d");
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    context.clearRect(0, 0, width, height);

    const padding = { top: 16, right: 76, bottom: 30, left: 10 };
    const plotWidth = width - padding.left - padding.right;
    const plotHeight = height - padding.top - padding.bottom;
    if (plotWidth <= 0 || plotHeight <= 0) return;

    const lowest = Math.min(...candles.map(item => item.low));
    const highest = Math.max(...candles.map(item => item.high));
    const extra = (highest - lowest) * 0.12 || Math.max(1, highest * 0.01);
    const minValue = lowest - extra;
    const maxValue = highest + extra;
    const y = value => padding.top + ((maxValue - value) / (maxValue - minValue)) * plotHeight;
    const step = plotWidth / candles.length;
    const candleWidth = Math.max(2, Math.min(11, step * 0.58));

    context.font = "11px system-ui, sans-serif";
    context.textAlign = "right";
    context.textBaseline = "middle";
    for (let line = 0; line <= 4; line += 1) {
      const value = maxValue - ((maxValue - minValue) * line) / 4;
      const lineY = padding.top + (plotHeight * line) / 4;
      context.strokeStyle = "#26364d";
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(padding.left, lineY);
      context.lineTo(width - padding.right + 8, lineY);
      context.stroke();
      context.fillStyle = "#91a2b9";
      context.fillText(axisPrice(value), width - 7, lineY);
    }

    const drawAverage = (windowSize, color) => {
      context.beginPath(); context.strokeStyle = color; context.lineWidth = 1.6;
      let started = false;
      candles.forEach((_, index) => {
        const average = movingAverage(candles, index, windowSize);
        if (average === null) return;
        const x = padding.left + step * index + step / 2;
        if (!started) { context.moveTo(x, y(average)); started = true; }
        else context.lineTo(x, y(average));
      });
      if (started) context.stroke();
    };
    drawAverage(20, "#73a7ff");
    drawAverage(5, "#e9c46a");

    candles.forEach((candle, index) => {
      const centerX = padding.left + step * index + step / 2;
      const rising = candle.close >= candle.open;
      const color = rising ? "#35c78a" : "#ff737e";
      const top = y(Math.max(candle.open, candle.close));
      const bottom = y(Math.min(candle.open, candle.close));
      context.strokeStyle = color;
      context.lineWidth = 1.3;
      context.beginPath(); context.moveTo(centerX, y(candle.high)); context.lineTo(centerX, y(candle.low)); context.stroke();
      context.fillStyle = color;
      context.fillRect(centerX - candleWidth / 2, top, candleWidth, Math.max(1.5, bottom - top));
    });

    context.fillStyle = "#91a2b9";
    context.textAlign = "center";
    context.textBaseline = "top";
    for (let tick = 0; tick < 5; tick += 1) {
      const index = Math.round((tick / 4) * (candles.length - 1));
      const x = padding.left + step * index + step / 2;
      context.fillText(labelAt(index, selectedRange, candles.length), x, height - padding.bottom + 9);
    }
  }

  function updateStats(stock) {
    const first = candles[0];
    const last = candles[candles.length - 1];
    const high = Math.max(...candles.map(item => item.high));
    const low = Math.min(...candles.map(item => item.low));
    $("chartOpen").textContent = formatPrice(first.open);
    $("chartHigh").textContent = formatPrice(high);
    $("chartLow").textContent = formatPrice(low);
    $("chartClose").textContent = formatPrice(last.close);
    $("chartSubtitle").textContent = `${stock.name}（${stock.code}） · ${RANGES[selectedRange].label} · 現在価格に連動`;
  }

  function render() {
    const stock = window.JStock.Market.getQuote(selectedCode) || window.JStock.Market.getStocks()[0];
    if (!stock) return;
    selectedCode = stock.code;
    candles = makeCandles(stock, selectedRange);
    updateStats(stock);
    drawChart();
  }

  function init() {
    const select = $("chartStock");
    const stocks = window.JStock.Market.getStocks();
    if (!select || !stocks.length) return;

    selectedCode = stocks[0].code;
    select.innerHTML = stocks.map(stock => {
      const option = document.createElement("option");
      option.value = stock.code;
      option.textContent = `${stock.name}（${stock.code}）`;
      return option.outerHTML;
    }).join("");
    select.value = selectedCode;
    select.addEventListener("change", () => { selectedCode = select.value; render(); });

    document.querySelectorAll("[data-chart-range]").forEach(button => {
      button.addEventListener("click", () => {
        selectedRange = button.dataset.chartRange;
        document.querySelectorAll("[data-chart-range]").forEach(item => {
          const active = item === button;
          item.classList.toggle("active", active);
          item.setAttribute("aria-pressed", String(active));
        });
        render();
      });
    });
    window.addEventListener("resize", drawChart);
    render();
  }

  return { init, render };
})();
