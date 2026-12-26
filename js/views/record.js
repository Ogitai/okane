// 「記録」の画面：月ごとの泡のカレンダーと、日ごとの一覧
import { h } from "../dom.js";
import { categoryBadge, icon } from "../icons.js";
import { monthHead, openForm } from "../form.js";
import { renderCalendar } from "../calendar.js";
import { BEFORE_ID, categoryName, entriesIn, removeEntry, saveEntry } from "../model.js";
import { formatDate, formatMonth, monthOf } from "../dates.js";
import { yen } from "../money.js";

export function renderRecord(root, ctx) {
  const { data } = ctx;
  root.append(monthHead(ctx, formatMonth(ctx.viewMonth)), renderCalendar(ctx, ctx.viewMonth));

  if (ctx.viewMonth === ctx.month && ctx.month === ctx.firstMonth && !hasBefore(data)) {
    root.append(h("button", { type: "button", class: "notice", onclick: () => openBefore(ctx) },
      "使い始める前に今月使った分を、まとめて入れる"));
  }

  const bills = data.bills.filter((b) => monthOf(b.date) === ctx.viewMonth);
  if (bills.length > 0) {
    root.append(h("h2", { class: "date-head" }, "クレカの引き落とし"), h("ul", { class: "rows" }, bills.map((b) =>
      h("li", {}, h("span", {}, b.name, h("small", {}, formatDate(b.date))), h("span", { class: "num" }, yen(-b.amount))))));
  }

  const entries = entriesIn(data, ctx.viewMonth).map((e, i) => ({ e, i }))
    .sort((a, b) => b.e.date.localeCompare(a.e.date) || b.i - a.i) // 新しい順
    .map(({ e }) => e);
  if (entries.length === 0) {
    root.append(h("p", { class: "empty" }, "この月の記録はまだありません。下の＋から入れられます"));
    return;
  }
  for (const date of new Set(entries.map((e) => e.date))) {
    root.append(h("h2", { class: "date-head" }, formatDate(date)),
      h("ul", { class: "rows" }, entries.filter((e) => e.date === date).map((e) => entryRow(ctx, e))));
  }
}

export const hasBefore = (data) => data.entries.some((e) => e.categoryId === BEFORE_ID);

// 記録1件の行。押すと直せる
export function entryRow(ctx, e, before) {
  const { data } = ctx;
  const badge = e.dir === "in" ? h("span", { class: "badge c-in" }, icon("plus")) : categoryBadge(data.categories.find((c) => c.id === e.categoryId) ?? { name: e.categoryName });
  return h("li", {}, h("button", { type: "button", class: "row-button", onclick: () => { before?.(); openEdit(ctx, e); } },
    badge,
    h("span", {}, categoryName(data, e.categoryId, e.categoryName), e.memo || e.card ? h("small", {}, [e.card ? "クレカ払い" : "", e.memo].filter(Boolean).join("・")) : null),
    h("span", { class: e.dir === "in" ? "num in" : "num" }, (e.dir === "in" ? "+" : "-") + yen(e.amount))));
}

export function openBefore(ctx) {
  openForm({
    title: "使い始める前の分",
    fields: [{ name: "amount", label: "今月すでに使った額", type: "yen", hint: "だいたいの額でかまいません。家賃やサブスクなど「定期」に登録する分は入れません" }],
    onSave: ({ amount }) => {
      if (amount === 0) throw new Error("1円以上を入れてください");
      return ctx.commit((d) => saveEntry(d, { date: `${ctx.month}-01`, dir: "out", amount, categoryId: BEFORE_ID, memo: "" }));
    },
  });
}

function openEdit(ctx, e) {
  const options = ctx.data.categories.map((c) => [c.id, c.name]);
  // 消した種類の記録でも、そのまま保存できるようにする
  if (e.dir === "out" && !options.some(([id]) => id === e.categoryId)) options.push([e.categoryId, e.categoryName]);
  openForm({
    title: "記録を直す",
    fields: [
      { name: "amount", label: "金額（円）", type: "yen", value: e.amount },
      ...(e.dir === "out" ? [{ name: "categoryId", label: "種類", type: "select", value: e.categoryId, options }, { name: "pay", label: "払い方", type: "select", value: e.card ? "card" : "cash", options: [["cash", "現金や口座"], ["card", "クレカ"]] }] : []),
      { name: "date", label: "日付", type: "date", value: e.date, min: `${ctx.firstMonth}-01`, max: ctx.today },
      { name: "memo", label: "メモ", type: "text", value: e.memo, optional: true },
    ],
    onSave: (v) => {
      if (v.amount === 0) throw new Error("1円以上を入れてください");
      return ctx.commit((d) => saveEntry(d, { ...e, ...v, memo: v.memo ?? "", card: v.pay === "card" }), "記録を直しました");
    },
    onDelete: () => ctx.commit((d) => removeEntry(d, e.id), "記録を削除しました"),
    deleteConfirm: "この記録を削除しますか？",
  });
}
