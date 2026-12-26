// 残りのお金を「水」で見せる
//
// 同じ文字を2枚重ねておき、上の1枚（青い水と白い文字）を波の形に切りぬく。
// だから、文字の色は水面のところでちょうど切りかわる。
import { h } from "./dom.js";

const TOP = 0.8; // 満タンのときの水の高さ（上の見出しにはかからない）
let shown = 0; // いま見えている高さ。画面を作り直しても、続きから動かす

// level は 0（空）〜 1（満タン）。makeText は文字の部品を新しく作る関数
export function renderWater(level, makeText) {
  const front = h("div", { class: "water-front", "aria-hidden": "true" }, makeText());
  const box = h("div", { class: "water" }, h("div", { class: "water-back" }, makeText()), front);

  const target = Math.min(1, Math.max(0, level));
  const from = shown;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let current = still ? target : from;
  let swell = 0;
  let phase = 0;

  function draw() {
    shown = current;
    const w = box.clientWidth;
    const height = box.clientHeight;
    if (!w) return;
    const y = current > 0.001 ? height * (1 - current * TOP) : height + 40;
    const amp = 5 + swell;
    let d = `M0 ${height}`;
    for (let x = 0; x <= w + 8; x += 8) {
      d += `L${x} ${(y + Math.sin(x / 58 + phase) * amp + Math.sin(x / 31 - phase * 1.4) * amp * 0.35).toFixed(1)}`;
    }
    front.style.clipPath = `path("${d}L${w + 8} ${height}Z")`;
  }

  // 水面が動いてから、だんだん静かになって止まる
  let start;
  function step(now) {
    if (!box.isConnected) return;
    start ??= now;
    const t = now - start;
    const p = Math.min(1, t / 1100);
    current = from + (target - from) * (1 - (1 - p) ** 3);
    swell = 11 * Math.exp(-t / 800);
    phase = t / 420;
    draw();
    if (t < 4200) requestAnimationFrame(step);
  }
  requestAnimationFrame((now) => (still ? draw() : step(now)));
  new ResizeObserver(draw).observe(box);
  return box;
}
