// 「予算」の画面：使えるお金を種類ごとに分ける
import { h } from "../dom.js";
import { bar, monthHead, openForm } from "../form.js";
import { categoryRows, monthSummary, monthTotals, unassigned } from "../calc.js";
import { addCategory, removeCategory, renameCategory, setBudget } from "../model.js";
import { formatMonth } from "../dates.js";
import { yen } from "../money.js";

export function renderBudget(root, ctx) {
  const { data, viewMonth: ym } = ctx;
  const editable = ym === ctx.month; // 終わった月の予算は変えない
  const s = monthSummary(data, ym);
  const rest = unassigned(data, ym);

  root.append(monthHead(ctx, formatMonth(ym)));
  root.append(h("section", { class: "card" },
    h("ul", { class: "rows" },
      h("li", {}, h("span", {}, "使えるお金"), h("span", { class: "num" }, yen(s.usable))),
      h("li", { class: "total" }, h("span", {}, rest < 0 ? "分けすぎている額" : "まだ分けていない額"),
        h("span", { class: rest < 0 ? "num over" : "num" }, yen(Math.abs(rest))))),
    rest < 0 ? h("p", { class: "status error" }, "予算の合計が、使えるお金を超えています") : null));

  root.append(h("h2", {}, "種類ごとの予算"));
  if (editable) root.append(h("p", { class: "sub" }, "押すと予算を決められます。決めた額は来月にも引きつがれます"));
  root.append(h("ul", { class: "budget-list" }, categoryRows(data, ym).map((r) => {
    const body = [
      h("span", { class: "budget-top" }, h("strong", {}, r.name),
        h("span", { class: r.budget > 0 && r.left < 0 ? "num over" : "num" },
          r.budget === 0 ? "予算なし" : r.left < 0 ? `${yen(-r.left)}オーバー` : `あと${yen(r.left)}`)),
      r.budget > 0 ? bar(r.spent, r.budget, r.name) : null,
      h("span", { class: "sub" }, r.budget > 0 ? `${yen(r.spent)} 使用 / ${yen(r.budget)}` : `${yen(r.spent)} 使用`),
    ];
    const c = editable && data.categories.find((x) => x.id === r.id);
    return h("li", {}, c ? h("button", { type: "button", class: "budget-button", onclick: () => openCategory(ctx, c) }, body) : body);
  })));
  if (editable) root.append(h("button", { type: "button", class: "plain wide", onclick: () => openCategory(ctx, null) }, "＋ 種類を追加"));

  // 棒の長さは、一番多い月（種類）を100%にして比べる
  const chart = (title, items) => {
    const max = Math.max(1, ...items.map((i) => i.spent));
    root.append(h("h2", {}, title), h("ul", { class: "chart" }, items.map((i) => {
      const fill = h("div", { class: "bar-fill" });
      fill.style.width = `${(i.spent / max) * 100}%`;
      return h("li", {}, h("span", {}, i.name), h("div", { class: "bar" }, fill), h("span", { class: "num" }, yen(i.spent)));
    })));
  };
  const used = categoryRows(data, ym).filter((r) => r.spent > 0).sort((a, b) => b.spent - a.spent);
  if (used.length > 0) chart("何に使ったか", used);
  chart("月ごとの支出", monthTotals(data, 6).map((t) => ({ name: `${Number(t.ym.slice(5))}月`, spent: t.spent })));
}

function openCategory(ctx, c) {
  openForm({
    title: c ? "予算を決める" : "種類を追加",
    fields: [
      { name: "budget", label: "1か月の予算（円）", type: "yen", value: c?.budget || "", optional: true },
      { name: "name", label: "種類の名前", type: "text", value: c?.name },
    ],
    onSave: (v) => ctx.commit((d) => {
      const id = c?.id ?? addCategory(d, v.name);
      renameCategory(d, id, v.name);
      setBudget(d, id, v.budget ?? 0);
    }),
    onDelete: c && ctx.data.categories.length > 1 ? () => ctx.commit((d) => removeCategory(d, c.id)) : null,
    deleteText: "この種類を削除する",
    deleteConfirm: `「${c?.name}」を削除しますか？これまでの支出の記録は残ります`,
  });
}
