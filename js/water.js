// 残りのお金を「水」で見せる
//
// 同じ文字を2枚重ねておき、上の1枚（青い水と白い文字）を波の形に切りぬく。
// だから、文字の色は水面のところでちょうど切りかわる。
import { h } from "./dom.js";

const TOP = 0.8; // 満タンのときの水の高さ（上の見出しにはかからない）
let shown = { main: 0, upper: 0 }; // いま見えている高さ。画面を作り直しても、続きから動かす

// level … 濃い水の高さ（貯金した場合に使えるお金）。0（空）〜 1（満タン）
// upper … うすい水の高さ（今月あと使えるお金）。level との差が「貯金に回す分」になる
// makeText … 文字の部品を新しく作る関数
export function renderWater(level, upper, makeText) {
  const front = h("div", { class: "water-front", "aria-hidden": "true" }, makeText());
  const shallow = h("div", { class: "water-shallow" });
  const box = h("div", { class: "water" }, shallow, h("div", { class: "water-back" }, makeText()), front);

  const limit = (v) => Math.min(1, Math.max(0, v));
  const target = { main: limit(level), upper: limit(upper) };
  const from = shown;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let current = still ? target : from;
  let swell = 0;
  let phase = 0;

  // 水面の波の形を作る
  function wave(amount, shift, w, height) {
    const y = amount > 0.001 ? height * (1 - amount * TOP) : height + 40;
    const amp = 5 + swell;
    let d = `M0 ${height}`;
    for (let x = 0; x <= w + 8; x += 8) {
      d += `L${x} ${(y + Math.sin(x / 58 + phase + shift) * amp + Math.sin(x / 31 - phase * 1.4) * amp * 0.35).toFixed(1)}`;
    }
    return `path("${d}L${w + 8} ${height}Z")`;
  }

  function draw() {
    shown = current;
    const w = box.clientWidth;
    const height = box.clientHeight;
    if (!w) return;
    front.style.clipPath = wave(current.main, 0, w, height);
    // 貯金に回す分がなければ、うすい水は濃い水にぴったり隠れるようにする
    shallow.style.clipPath = wave(current.upper, current.upper - current.main > 0.01 ? 0.9 : 0, w, height);
  }

  // 水面が動いてから、だんだん静かになって止まる
  let start;
  function step(now) {
    if (!box.isConnected) return;
    start ??= now;
    const t = now - start;
    const ease = 1 - (1 - Math.min(1, t / 1100)) ** 3;
    current = { main: from.main + (target.main - from.main) * ease, upper: from.upper + (target.upper - from.upper) * ease };
    swell = 11 * Math.exp(-t / 800);
    phase = t / 420;
    draw();
    if (t < 4200) requestAnimationFrame(step);
  }
  requestAnimationFrame((now) => (still ? draw() : step(now)));
  new ResizeObserver(draw).observe(box);
  return box;
}
