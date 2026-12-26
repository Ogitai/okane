// 「記録」の画面：使ったお金と臨時の収入
import { h } from "../dom.js";
import { monthHead, openForm } from "../form.js";
import { BEFORE_ID, categoryName, entriesIn, removeEntry, saveEntry } from "../model.js";
import { formatDate, formatMonth } from "../dates.js";
import { parseYen, yen } from "../money.js";

export function renderRecord(root, ctx) {
  if (ctx.viewMonth === ctx.month) renderQuick(root, ctx);
  root.append(monthHead(ctx, formatMonth(ctx.viewMonth)));

  const { data } = ctx;
  if (ctx.viewMonth === ctx.month && ctx.month === ctx.firstMonth && !data.entries.some((e) => e.categoryId === BEFORE_ID)) {
    root.append(h("button", { type: "button", class: "notice", onclick: () => openBefore(ctx) },
      "使い始める前に今月使った分を、まとめて入れる"));
  }

  const entries = entriesIn(data, ctx.viewMonth).map((e, i) => ({ e, i }))
    .sort((a, b) => b.e.date.localeCompare(a.e.date) || b.i - a.i); // 新しい順
  root.append(entries.length === 0
    ? h("p", { class: "empty" }, "この月の記録はありません")
    : h("ul", { class: "rows" }, entries.map(({ e }) => h("li", {},
      h("button", { type: "button", class: "row-button", onclick: () => openEdit(ctx, e) },
        h("span", {},
          h("small", {}, formatDate(e.date)),
          categoryName(data, e.categoryId, e.categoryName),
          e.memo ? h("small", { class: "memo" }, e.memo) : null),
        h("span", { class: e.dir === "in" ? "num in" : "num" }, (e.dir === "in" ? "+" : "-") + yen(e.amount)))))));
}

// すぐ入れるための欄：金額 → 種類 → 保存
function renderQuick(root, ctx) {
  let dir = "out";
  let categoryId = null;
  const error = h("p", { class: "status error", role: "alert", hidden: true });
  const amount = h("input", { type: "text", inputMode: "numeric", class: "amount", placeholder: "0", autocomplete: "off", "aria-label": "金額" });
  const date = h("input", { type: "date", value: ctx.today, min: `${ctx.firstMonth}-01`, max: ctx.today, "aria-label": "日付" });
  const memo = h("input", { type: "text", placeholder: "メモ（任意）", maxLength: 40, "aria-label": "メモ" });

  const dirs = [["out", "使った"], ["in", "臨時の収入"]].map(([value, label]) =>
    h("button", { type: "button", "data-value": value, onclick: () => { dir = value; draw(); } }, label));
  const chips = ctx.data.categories.map((c) =>
    h("button", { type: "button", "data-value": c.id, onclick: () => { categoryId = c.id; draw(); } }, c.name));
  const chipBox = h("div", { class: "chips", role: "group", "aria-label": "種類" }, chips);

  function draw() {
    dirs.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.value === dir)));
    chips.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.value === categoryId)));
    chipBox.hidden = dir === "in";
  }
  draw();

  const fail = (text) => {
    error.textContent = text;
    error.hidden = false;
  };
  root.append(h("form", {
    class: "card quick",
    noValidate: true,
    onsubmit: (e) => {
      e.preventDefault();
      const value = parseYen(amount.value);
      if (!value) return fail("金額を1円以上の整数で入れてください");
      if (dir === "out" && !categoryId) return fail("種類を選んでください");
      if (!date.value || !date.checkValidity()) return fail("日付を確かめてください（今日までの日付を選べます）");
      ctx.commit((d) => saveEntry(d, { date: date.value, dir, amount: value, categoryId, memo: memo.value.trim() }));
    },
  },
  h("div", { class: "switch", role: "group", "aria-label": "使ったか入ったか" }, dirs),
  h("div", { class: "amount-row" }, amount, h("span", {}, "円")),
  chipBox,
  h("div", { class: "two" }, date, memo),
  error,
  h("button", { type: "submit", class: "primary wide" }, "保存")));
}

function openBefore(ctx) {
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
      ...(e.dir === "out" ? [{ name: "categoryId", label: "種類", type: "select", value: e.categoryId, options }] : []),
      { name: "date", label: "日付", type: "date", value: e.date, min: `${ctx.firstMonth}-01`, max: ctx.today },
      { name: "memo", label: "メモ", type: "text", value: e.memo, optional: true },
    ],
    onSave: (v) => {
      if (v.amount === 0) throw new Error("1円以上を入れてください");
      return ctx.commit((d) => saveEntry(d, { ...e, ...v, memo: v.memo ?? "" }));
    },
    onDelete: () => ctx.commit((d) => removeEntry(d, e.id)),
    deleteConfirm: "この記録を削除しますか？",
  });
}
