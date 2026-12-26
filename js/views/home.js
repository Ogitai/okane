// 「ホーム」の画面：上が残りの水、その下に泡のカレンダー
import { h } from "../dom.js";
import { icon } from "../icons.js";
import { renderWater } from "../water.js";
import { renderCalendar } from "../calendar.js";
import { monthSummary, perDay, upcoming } from "../calc.js";
import { needsBackup } from "../store.js";
import { formatDate } from "../dates.js";
import { yen } from "../money.js";
import { openBill } from "./plan.js";

export function renderHome(root, ctx) {
  const { data, today, month } = ctx;
  const s = monthSummary(data, month);
  const over = s.leftBeforeSaving < 0;
  const empty = data.recurring.length === 0 && s.income === 0; // まだ何も登録していない

  // 水の中と外で同じ文字を出すので、作り方を関数にしておく
  const text = () => h("div", { class: "water-text" }, empty
    ? [h("p", { class: "water-lead" }, "ここに、今月使えるお金がたまります")]
    : [
      h("p", {}, over ? "今月のオーバー" : "今月あと"),
      h("p", { class: Math.abs(s.leftBeforeSaving) >= 1000000 ? "big long num" : "big num" }, Math.abs(s.leftBeforeSaving).toLocaleString("ja-JP"), h("small", {}, "円")),
      s.pending > 0 ? h("p", { class: "after-saving" }, s.left < 0
        ? ["貯金するには ", h("b", { class: "num" }, yen(-s.left)), " 足りません"]
        : ["貯金した場合 ", h("b", { class: "num" }, yen(s.left))]) : null,
      over ? null : h("p", { class: "per-day" }, `1日あたり ${yen(perDay(s.left, today))}${s.pending > 0 ? "（貯金した場合）" : ""}`),
    ]);
  const full = s.usable + s.pending; // 今月の満タン（もう貯金した分は入れない）
  const level = (v) => (full > 0 ? v / full : 0);

  root.append(h("section", { class: over ? "hero over" : "hero" },
    h("div", { class: "hero-head" },
      h("h1", {}, `${Number(month.slice(5))}月`),
      h("button", { type: "button", class: "round", "aria-label": "設定", onclick: () => ctx.go("settings") }, icon("gear"))),
    renderWater(level(s.left), level(s.leftBeforeSaving), text),
    empty ? h("button", { type: "button", class: "primary hero-start", onclick: () => ctx.go("setup") }, "お金の流れを登録する") : null));

  root.append(renderCalendar(ctx, month));

  const body = h("div", { class: "page" });
  if (needsBackup(data, today)) {
    body.append(h("button", { type: "button", class: "notice", onclick: () => ctx.go("settings") },
      "30日以上バックアップしていません。ここから書き出せます"));
  }

  const list = upcoming(data, today);
  body.append(h("h2", {}, "30日以内の予定"));
  body.append(list.length === 0
    ? h("p", { class: "empty" }, "予定はありません")
    : h("ul", { class: "rows" }, list.map((u) => h("li", {},
      h("span", {}, u.name, h("small", {}, formatDate(u.date))),
      h("span", { class: u.dir === "in" ? "num in" : "num" }, (u.dir === "in" ? "+" : "-") + yen(u.amount))))));

  const line = (label, value, cls) => h("li", { class: cls }, h("span", {}, label), h("span", { class: "num" }, value));
  body.append(h("h2", {}, "使えるお金の計算"), h("ul", { class: "rows" },
    line("入るお金", yen(s.income)),
    line("固定費", yen(-s.fixed)),
    line("クレカの引き落とし", yen(-s.bills)),
    s.saving > s.pending ? line("貯金した分", yen(-(s.saving - s.pending))) : null,
    line("使った額", yen(-s.spent)),
    line("今月あと使えるお金", yen(s.leftBeforeSaving), "total"),
    s.pending > 0 ? [line("これから貯金する分", yen(-s.pending)), line("貯金した場合に使えるお金", yen(s.left), "total")] : null));
  if (s.cardSpent > 0) {
    body.append(h("p", { class: "sub" }, `ほかに、今月クレカで ${yen(s.cardSpent)}使っています。引き落としの月に引くので、上の計算には入れていません`));
  }
  body.append(h("button", { type: "button", class: "plain wide", onclick: () => openBill(ctx, null) }, "クレカの引き落としを記録"));
  root.append(body);
}
