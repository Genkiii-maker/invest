/*
 * 資産推移チャート
 * 口座スナップショットのみを描画し、記録のない日の値は補完しません。
 */
window.JStock = window.JStock || {};
window.JStock.Performance = (() => {
  let account = null;
  let range = "1M";

  const $ = id => document.getElementById(id);
  const yen = value => `¥${Math.round(value).toLocaleString("ja-JP")}`;
  const ranges = {
    "1W": 7 * 24 * 60 * 60 * 1000,
    "1M": 30 * 24 * 60 * 60 * 1000,
    "3M": 90 * 24 * 60 * 60 * 1000,
    "1Y": 365 * 24 * 60 * 60 * 1000,
    "ALL": Infinity
  };

  function filteredSnapshots() {
    const all = Array.isArray(account?.snapshots) ? account.snapshots : [];
    if (!all.length) return [];
    const cutoff = Date.now() - ranges[range];
    const filtered = all.filter(item => new Date(item.date).getTime() >= cutoff);
    // 選択期間内に点が1つもない場合も、最新の記録は確認できるようにする。
    return filtered.length ? filtered : [all[all.length - 1]];
  }

  function setRange(nextRange) {
    if (!ranges[nextRange]) return;
    range = nextRange;
    document.querySelectorAll("[data-performance-range]").forEach(button => {
      const active = button.dataset.performanceRange === range;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    render();
  }

  function draw() {
    const canvas = $("performanceChart");
    if (!canvas) return;
    const width = Math.max(300, canvas.clientWidth);
    const height = Math.max(220, canvas.clientHeight);
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const points = filteredSnapshots();
    if (!points.length) {
      ctx.fillStyle = "#91a2b9";
      ctx.font = "13px system-ui";
      ctx.textAlign = "center";
      ctx.fillText("口座を作成すると、ここに資産推移が記録されます。", width / 2, height / 2);
      return;
    }

    const pad = { top: 18, right: 16, bottom: 34, left: 76 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;
    const values = points.flatMap(p => [p.totalAssets, p.cash, p.equityValue]);
    let min = Math.min(...values);
    let max = Math.max(...values);
    if (min === max) { min -= Math.max(1, min * 0.03); max += Math.max(1, max * 0.03); }
    const extra = (max - min) * 0.12;
    min = Math.max(0, min - extra);
    max += extra;

    const x = index => pad.left + (points.length === 1 ? plotW / 2 : index / (points.length - 1) * plotW);
    const y = value => pad.top + (max - value) / (max - min) * plotH;

    ctx.font = "10px system-ui";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#91a2b9";
    for (let i = 0; i <= 4; i++) {
      const value = min + (max - min) * i / 4;
      const yy = y(value);
      ctx.strokeStyle = "#26364d";
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(pad.left, yy); ctx.lineTo(width - pad.right, yy); ctx.stroke();
      ctx.fillText(yen(value), pad.left - 8, yy);
    }

    const series = [
      { key: "totalAssets", color: "#35c78a", width: 2.8 },
      { key: "cash", color: "#73a7ff", width: 1.8 },
      { key: "equityValue", color: "#e9c46a", width: 1.8 }
    ];
    series.forEach(item => {
      ctx.beginPath();
      points.forEach((point, index) => {
        const px = x(index), py = y(point[item.key]);
        if (index === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.strokeStyle = item.color;
      ctx.lineWidth = item.width;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.stroke();
      if (points.length === 1) {
        ctx.beginPath(); ctx.arc(x(0), y(points[0][item.key]), 4, 0, Math.PI * 2);
        ctx.fillStyle = item.color; ctx.fill();
      }
    });

    ctx.fillStyle = "#91a2b9";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    const first = new Date(points[0].date);
    const last = new Date(points[points.length - 1].date);
    const fmt = date => date.toLocaleDateString("ja-JP", { month: "2-digit", day: "2-digit" });
    ctx.fillText(fmt(first), pad.left, height - pad.bottom + 10);
    if (points.length > 1) ctx.fillText(fmt(last), width - pad.right, height - pad.bottom + 10);
  }

  function render() {
    const points = filteredSnapshots();
    const latest = points[points.length - 1];
    const count = $("performanceCount");
    const latestText = $("performanceLatest");
    if (count) count.textContent = `${points.length.toLocaleString("ja-JP")}件の記録`;
    if (latestText) {
      latestText.textContent = latest
        ? `最新記録：${new Date(latest.date).toLocaleString("ja-JP")}`
        : "まだ記録がありません";
    }
    draw();
  }

  function init() {
    document.querySelectorAll("[data-performance-range]").forEach(button => {
      button.addEventListener("click", () => setRange(button.dataset.performanceRange));
    });
    window.addEventListener("resize", draw);
    render();
  }

  function update(nextAccount) {
    account = nextAccount;
    render();
  }

  return { init, update, render };
})();
