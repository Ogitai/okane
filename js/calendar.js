// 泡のカレンダー：たくさん使った日ほど泡が大きい
import { h } from "./dom.js";
import { openSheet } from "./form.js";
import { dailyGuide, dayTotals, monthSummary } from "./calc.js";
import { entriesIn } from "./model.js";
import { dateInMonth, formatDate, weekday } from "./dates.js";
import { yen } from "./money.js";
import { entryRow } from "./views/record.js";
import { openQuick } from "./views/quick.js";

const MIN = 13;
const MAX = 40;

export function renderCalendar(ctx, ym) {
  const totals = dayTotals(ctx.data, ym);
  const guide = dailyGuide(ctx.data, ym);
  const hasGuide = monthSummary(ctx.data, ym).income > 0; // 収入を登録するまでは目安を出さない
  // 一番使った日を最大の泡にする。ただし、少ししか使っていない月は小さいままにする
  const max = Math.max(guide * 2, 1000, ...totals);

  const cells = totals.map((spent, i) => {
    const date = dateInMonth(ym, i + 1);
    const over = hasGuide && spent > guide;
    const bubble = h("span", { class: spent === 0 ? "bubble none" : over ? "bubble over" : "bubble" });
    if (spent > 0) {
      // 面積が金額に比例するように、直径は平方根で決める
      const size = Math.max(MIN, Math.sqrt(spent / max) * MAX);
      bubble.style.width = bubble.style.height = `${size.toFixed(1)}px`;
    }
    return h("button", {
      type: "button",
      class: "day",
      disabled: date > ctx.today,
      "aria-current": date === ctx.today ? "date" : null,
      "aria-label": `${formatDate(date)} ${spent > 0 ? `${yen(spent)}使用${over ? "、目安より多い" : ""}` : "使用なし"}`,
      onclick: () => openDay(ctx, date, spent),
    }, h("span", { class: "bubble-box" }, bubble), h("span", { class: "day-num" }, String(i + 1)));
  });
  cells[0].style.gridColumnStart = String(weekday(`${ym}-01`) + 1);

  return h("section", { class: "deep", "aria-label": "日ごとに使った額" },
    h("div", { class: "week", "aria-hidden": "true" }, [..."日月火水木金土"].map((w) => h("span", {}, w))),
    h("div", { class: "days" }, cells),
    h("p", { class: "legend" }, h("span", {}, h("span", { class: "bubble" }), "使った日"),
      hasGuide ? h("span", {}, h("span", { class: "bubble over" }), `1日の目安 ${yen(guide)}より多い日`) : null));
}

// 日を押すと、その日の記録を見せる
function openDay(ctx, date, spent) {
  const entries = entriesIn(ctx.data, date.slice(0, 7)).filter((e) => e.date === date);
  openSheet(formatDate(date), (close) => [
    h("p", { class: "day-total num" }, yen(spent)),
    entries.length > 0
      ? h("ul", { class: "rows" }, entries.map((e) => entryRow(ctx, e, close)))
      : h("p", { class: "empty" }, "この日の記録はありません"),
    h("button", { type: "button", class: "primary wide", onclick: () => { close(); openQuick(ctx, date); } }, "この日に記録する"),
  ]);
}
