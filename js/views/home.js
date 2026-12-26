// 「ホーム」の画面：今月あといくら使えるか
import { h } from "../dom.js";
import { bar } from "../form.js";
import { monthSummary, perDay, upcoming } from "../calc.js";
import { needsBackup } from "../store.js";
import { formatDate } from "../dates.js";
import { yen } from "../money.js";

export function renderHome(root, ctx) {
  const { data, today, month } = ctx;
  const s = monthSummary(data, month);
  const over = s.left < 0;

  root.append(h("div", { class: "page-head" },
    h("h1", {}, `${Number(month.slice(5))}月`),
    h("button", { type: "button", class: "link", onclick: () => ctx.go("settings") }, "設定")));

  if (data.recurring.length === 0) {
    root.append(h("button", { type: "button", class: "notice", onclick: () => ctx.go("plan") },
      "まず、毎月入るお金と出ていくお金を登録します。ここを押してください"));
  }
  if (needsBackup(data, today)) {
    root.append(h("button", { type: "button", class: "notice", onclick: () => ctx.go("settings") },
      "30日以上バックアップしていません。ここから書き出せます"));
  }

  root.append(h("section", { class: "card hero" },
    h("p", { class: "sub" }, over ? "今月使えるお金を超えています" : "今月あと使えるお金"),
    h("p", { class: over ? "big over" : "big" }, yen(Math.abs(s.left)), over ? h("span", { class: "unit" }, "オーバー") : null),
    h("p", { class: "per-day" }, `1日あたり ${yen(perDay(s.left, today))}`),
    bar(s.spent, Math.max(0, s.usable), "使えるお金"),
    h("p", { class: "sub" }, `${yen(s.spent)} 使用 / ${yen(s.usable)}`)));

  root.append(h("button", { type: "button", class: "primary wide", onclick: () => ctx.go("record") }, "使ったお金を記録"));

  const line = (label, value, cls) => h("li", { class: cls }, h("span", {}, label), h("span", { class: "num" }, value));
  root.append(h("h2", {}, "今月の計算"), h("ul", { class: "rows" },
    line("入るお金", yen(s.income)),
    line("固定費", yen(-s.fixed)),
    line("貯金", yen(-s.saving)),
    line("使えるお金", yen(s.usable), "total")));

  const list = upcoming(data, today);
  root.append(h("h2", {}, "30日以内の予定"));
  root.append(list.length === 0
    ? h("p", { class: "empty" }, "予定はありません")
    : h("ul", { class: "rows" }, list.map((u) => h("li", {},
      h("span", {}, h("small", {}, formatDate(u.date)), u.name),
      h("span", { class: u.dir === "in" ? "num in" : "num" }, (u.dir === "in" ? "+" : "-") + yen(u.amount))))));
}
