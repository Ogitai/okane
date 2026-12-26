// 「ホーム」の画面：上が残りの水、その下に泡のカレンダー
import { h } from "../dom.js";
import { icon } from "../icons.js";
import { renderWater } from "../water.js";
import { renderCalendar } from "../calendar.js";
import { monthSummary, perDay, upcoming } from "../calc.js";
import { needsBackup } from "../store.js";
import { formatDate } from "../dates.js";
import { yen } from "../money.js";

export function renderHome(root, ctx) {
  const { data, today, month } = ctx;
  const s = monthSummary(data, month);
  const over = s.left < 0;
  const empty = data.recurring.length === 0 && s.income === 0; // まだ何も登録していない

  // 水の中と外で同じ文字を出すので、作り方を関数にしておく
  const text = () => h("div", { class: "water-text" }, empty
    ? [h("p", { class: "water-lead" }, "ここに、今月使えるお金がたまります")]
    : [
      h("p", {}, over ? "今月のオーバー" : "今月あと"),
      h("p", { class: Math.abs(s.left) >= 1000000 ? "big long num" : "big num" }, Math.abs(s.left).toLocaleString("ja-JP"), h("small", {}, "円")),
      h("p", { class: "per-day" }, over ? `使えるお金は ${yen(s.usable)}です` : `1日あたり ${yen(perDay(s.left, today))}`),
    ]);

  root.append(h("section", { class: over ? "hero over" : "hero" },
    h("div", { class: "hero-head" },
      h("h1", {}, `${Number(month.slice(5))}月`),
      h("button", { type: "button", class: "round", "aria-label": "設定", onclick: () => ctx.go("settings") }, icon("gear"))),
    renderWater(s.usable > 0 ? s.left / s.usable : 0, text),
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
    line("貯金", yen(-s.saving)),
    line("使えるお金", yen(s.usable), "total"),
    line("使った額", yen(-s.spent))));
  root.append(body);
}
