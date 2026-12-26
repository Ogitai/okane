// 金額の読み取りと表示（円の整数だけを扱う）
const MAX = 99999999;

// 「1,200」「１２００円」などを 1200 にする。読めないときは null
export function parseYen(text) {
  const s = String(text).normalize("NFKC").replace(/[,\s円¥\\]/g, "");
  if (!/^\d+$/.test(s)) return null;
  const n = Number(s);
  return n <= MAX ? n : null;
}

export function isYen(v) {
  return Number.isInteger(v) && v >= 0 && v <= MAX;
}

export function yen(n) {
  return `${(n || 0).toLocaleString("ja-JP")}円`; // 「-0円」にならないように
}
