/*
 * J-STOCK 設定・サンプルデータ
 * 銘柄の追加やテスト価格の変更は、まずこのファイルを編集してください。
 */
window.JStock = window.JStock || {};
window.JStock.Config = {
  STORAGE_KEY: "jstock_v02",
  LOT_SIZE: 100,
  MIN_INITIAL_CASH: 10000,
  CURRENCY: "JPY",
  SAMPLE_QUOTES: [
    { code: "7203", name: "トヨタ自動車", price: 2850, change: 32 },
    { code: "6758", name: "ソニーグループ", price: 3420, change: -18 },
    { code: "8306", name: "三菱UFJフィナンシャル・グループ", price: 1840, change: 21 },
    { code: "9984", name: "ソフトバンクグループ", price: 9200, change: -105 },
    { code: "9432", name: "NTT", price: 155.2, change: 0.8 },
    { code: "7974", name: "任天堂", price: 11200, change: 140 },
    { code: "6861", name: "キーエンス", price: 62000, change: -300 },
    { code: "4063", name: "信越化学工業", price: 5100, change: 45 }
  ]
};
