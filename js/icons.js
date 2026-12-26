// 線で描いた小さな絵（SVG）。24×24 のマスの中に描いている
import { h } from "./dom.js";
import { iconOf } from "./model.js";

const PATHS = {
  // 画面の部品
  drop: "M12 3C8 8 6 11 6 14.5a6 6 0 0 0 12 0C18 11 16 8 12 3Z",
  chart: "M5 20V12M12 20V5M19 20V9",
  list: "M9 6H20M9 12H20M9 18H20M4.5 6h.01M4.5 12h.01M4.5 18h.01",
  repeat: "M4 11V9a3 3 0 0 1 3-3H20M17 3l3 3-3 3M20 13v2a3 3 0 0 1-3 3H4M7 21l-3-3 3-3",
  plus: "M12 5V19M5 12H19",
  close: "M6 6L18 18M18 6L6 18",
  back: "M9 6H20V18H9L3 12ZM12 10l4 4M16 10l-4 4",
  gear: "M4 7H13M17 7H20M4 17H7M11 17H20M15 5v4M9 15v4",
  // 種類
  food: "M7 3V9M4 3V7a3 3 0 0 0 6 0V3M7 10V21M17 21V3c-3 1-4 5-4 9h4",
  daily: "M5 9H19L17.500 20H6.500ZM8 9L11 4M16 9L13 4",
  train: "M7 4H17a2 2 0 0 1 2 2V15a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM5 11H19M8 17l-2 4M16 17l2 4M9 14h.01M15 14h.01",
  play: "M4 7H20V10a2 2 0 0 0 0 4v3H4V14a2 2 0 0 0 0-4ZM14 7v2M14 11.500v1M14 15v2",
  cafe: "M5 9H16V15a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4ZM16 11h1.500a2.500 2.500 0 0 1 0 5H16M8 3v3M12 3v3",
  clothes: "M9 4L4 7l2 4 2-1V20H16V10l2 1 2-4-5-3a3 3 0 0 1-6 0Z",
  home: "M4 11L12 4l8 7M6 10V20H18V10M10 20V14h4v6",
  health: "M12 20C5 15 3 12 3 8.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 9 1.500C21 12 19 15 12 20Z",
  book: "M12 6C10 4.500 7 4 4 4.500V18.500c3-.5 6 0 8 1.500 2-1.500 5-2 8-1.500V4.500C17 4 14 4.500 12 6ZM12 6V20",
  gift: "M4 9H20V13H4ZM6 13V20H18V13M12 9V20M12 9C8 9 7 4 9.500 4 11 4 12 6 12 9c0-3 1-5 2.500-5C17 4 16 9 12 9",
  phone: "M8 3H16a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM11 18h2",
  other: "M6 12h.01M12 12h.01M18 12h.01",
};

export const CATEGORY_ICONS = {
  food: "食事", daily: "日用品", train: "交通", play: "遊び", cafe: "カフェ", clothes: "服",
  home: "家", health: "健康", book: "本・勉強", gift: "プレゼント", phone: "スマホ", other: "その他",
};

export function icon(name) {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  for (const [k, v] of Object.entries({ viewBox: "0 0 24 24", class: "icon", "aria-hidden": "true" })) svg.setAttribute(k, v);
  const path = document.createElementNS(NS, "path");
  path.setAttribute("d", PATHS[name] ?? PATHS.other);
  svg.append(path);
  return svg;
}

// 種類の色の付いた丸。色は CSS の .c-food などで決める
export const colorClass = (name) => `c-${CATEGORY_ICONS[name] ? name : "other"}`;
export function categoryBadge(category) {
  const name = iconOf(category);
  return h("span", { class: `badge ${colorClass(name)}` }, icon(name));
}
