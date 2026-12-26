// 「予算」の画面：使えるお金を種類ごとに分ける
import { h } from "../dom.js";
import { bar, monthHead, openForm } from "../form.js";
import { categoryBadge, colorClass } from "../icons.js";
import { categoryRows, monthSummary, monthTotals, unassigned } from "../calc.js";
import { addCategory, iconOf, removeCategory, renameCategory, setBudget, setIcon } from "../model.js";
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
      h("li", {}, h("span", {}, "使えるお金（貯金したあと）"), h("span", { class: "num" }, yen(s.usable))),
      h("li", { class: "total" }, h("span", {}, rest < 0 ? "分けすぎている額" : "まだ分けていない額"),
        h("span", { class: rest < 0 ? "num over" : "num" }, yen(Math.abs(rest))))),
    rest < 0 ? h("p", { class: "status error" }, "予算の合計が、使えるお金を超えています") : null));

  root.append(h("h2", {}, "種類ごとの予算"));
  if (editable) root.append(h("p", { class: "sub" }, "押すと予算を決められます。決めた額は来月にも引きつがれます"));
  const looks = (id, name) => data.categories.find((x) => x.id === id) ?? { name };
  root.append(h("ul", { class: "budget-list" }, categoryRows(data, ym).map((r) => {
    const look = looks(r.id, r.name);
    const over = r.budget > 0 && r.left < 0;
    const body = [
      categoryBadge(look),
      h("span", { class: "budget-main" },
        h("span", { class: "budget-top" }, h("strong", {}, r.name),
          h("span", { class: over ? "num over" : "num" }, r.budget === 0 ? "予算なし" : over ? `${yen(-r.left)}オーバー` : `あと${yen(r.left)}`)),
        r.budget > 0 ? bar(r.spent, r.budget, r.name, colorClass(iconOf(look))) : null,
        h("small", {}, r.budget > 0 ? `${yen(r.spent)} 使用 / ${yen(r.budget)}` : `${yen(r.spent)} 使用`)),
    ];
    const c = editable && data.categories.find((x) => x.id === r.id);
    return h("li", {}, c ? h("button", { type: "button", class: "budget-row", onclick: () => openCategory(ctx, c) }, body) : h("div", { class: "budget-row" }, body));
  })));
  if (editable) root.append(h("button", { type: "button", class: "plain wide", onclick: () => openCategory(ctx, null) }, "種類を追加"));

  // 月ごとの支出：一番多い月を100%の高さにして比べる
  const months = monthTotals(data, 6);
  const max = Math.max(1, ...months.map((t) => t.spent));
  root.append(h("h2", {}, "月ごとの支出"), h("ul", { class: "columns" }, months.map((t) => {
    const col = h("span", { class: t.ym === ym ? "column now" : "column" });
    col.style.height = `${Math.max(2, (t.spent / max) * 110)}px`;
    return h("li", {}, h("small", { class: "num" }, t.spent.toLocaleString("ja-JP")), col, h("span", {}, `${Number(t.ym.slice(5))}月`));
  })));
}

function openCategory(ctx, c) {
  openForm({
    title: c ? "予算を決める" : "種類を追加",
    fields: [
      { name: "budget", label: "1か月の予算（円）", type: "yen", value: c?.budget || "", optional: true },
      { name: "name", label: "種類の名前", type: "text", value: c?.name },
      { name: "icon", label: "絵", type: "icon", value: iconOf(c) },
    ],
    onSave: (v) => ctx.commit((d) => {
      const id = c?.id ?? addCategory(d, v.name);
      renameCategory(d, id, v.name);
      setBudget(d, id, v.budget ?? 0);
      setIcon(d, id, v.icon);
    }),
    onDelete: c && ctx.data.categories.length > 1 ? () => ctx.commit((d) => removeCategory(d, c.id)) : null,
    deleteText: "この種類を削除する",
    deleteConfirm: `「${c?.name}」を削除しますか？これまでの支出の記録は残ります`,
  });
}
