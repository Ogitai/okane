// 「定期と貯金」の画面
import { h } from "../dom.js";
import { bar, openForm } from "../form.js";
import { monthsToGoal } from "../calc.js";
import { removeBill, removeGoal, removeRecurring, saveBill, saveGoal, saveRecurring, setActual, toggleSaved } from "../model.js";
import { dateInMonth, formatDate, formatMonth, monthOf, shiftMonth } from "../dates.js";
import { yen } from "../money.js";

const range = (n) => Array.from({ length: n }, (_, i) => i + 1);

export function renderPlan(root, ctx) {
  root.append(h("h1", {}, "定期と貯金"));
  root.append(
    h("h2", {}, "クレカの引き落とし"), ...billSection(ctx),
    h("h2", {}, "貯金の目標"), ...goalSection(ctx),
    h("h2", {}, "入るお金"), ...recurringSection(ctx, "in"),
    h("h2", {}, "出ていくお金"), ...recurringSection(ctx, "out"));
}

// 最初の案内（setup.js）でも同じ部品を使う
export function recurringSection(ctx, dir) {
  const title = dir === "in" ? "入るお金" : "出ていくお金";
  const list = ctx.data.recurring.filter((r) => r.dir === dir);
  return [h("ul", { class: "rows" }, list.map((r) => {
    const now = ctx.data.months[ctx.month].recurring.find((x) => x.id === r.id);
    const when = `${r.cycle === "yearly" ? `毎年${r.month}月` : "毎月"}${r.day}日`;
    const notes = [when, r.card ? "クレカ払い" : null, r.endMonth ? `${formatMonth(r.endMonth)}まで` : null, now && now.actual !== null ? `今月は${yen(now.actual)}` : null];
    return h("li", {}, h("button", { type: "button", class: "row-button", onclick: () => openRecurring(ctx, dir, r) },
      h("span", {}, r.name, h("small", {}, notes.filter(Boolean).join("・"))),
      h("span", { class: dir === "in" ? "num in" : "num" }, (dir === "in" ? "+" : "-") + yen(r.amount))));
  })), h("button", { type: "button", class: "plain wide", onclick: () => openRecurring(ctx, dir, null) }, `${title}を追加`)];
}

function openRecurring(ctx, dir, r) {
  const now = r && ctx.data.months[ctx.month].recurring.find((x) => x.id === r.id);
  openForm({
    title: `${dir === "in" ? "入るお金" : "出ていくお金"}を${r ? "直す" : "追加"}`,
    fields: [
      { name: "name", label: "名前", type: "text", value: r?.name },
      { name: "amount", label: "金額（円）", type: "yen", value: r?.amount, hint: dir === "in" ? "毎月変わるものは、だいたいの額を入れます" : null },
      ...(now ? [{ name: "actual", label: "今月だけの実際の額（円）", type: "yen", value: now.actual, optional: true, hint: "空のままなら、上の金額で計算します", showIf: (v) => v.pay !== "card" }] : []),
      ...(dir === "out" ? [{ name: "pay", label: "払い方", type: "select", value: r?.card ? "card" : "cash", options: [["cash", "現金や口座"], ["card", "クレカ"]], hint: "クレカにすると、引き落としの額に入っているものとして、ここでは引きません" }] : []),
      { name: "cycle", label: "くり返し", type: "select", value: r?.cycle ?? "monthly", options: [["monthly", "毎月"], ["yearly", "毎年"]] },
      { name: "month", label: "月", type: "select", value: r?.month ?? Number(ctx.month.slice(5)), options: range(12).map((m) => [m, `${m}月`]), showIf: (v) => v.cycle === "yearly" },
      { name: "day", label: "日にち", type: "select", value: r?.day ?? 1, options: range(31).map((d) => [d, `${d}日`]), hint: "その日がない月は、月末の日になります" },
      { name: "endMonth", label: "終わる月（決まっていれば）", type: "month", value: r?.endMonth, optional: true },
    ],
    onSave: (v) => {
      if (v.endMonth && !/^\d{4}-(0[1-9]|1[0-2])$/.test(v.endMonth)) throw new Error("「終わる月」は 2027-03 のように入れてください");
      return ctx.commit((d) => {
        const id = saveRecurring(d, { id: r?.id, name: v.name, dir, amount: v.amount, cycle: v.cycle, day: Number(v.day), month: v.month ? Number(v.month) : null, endMonth: v.endMonth, card: v.pay === "card" });
        if (now) setActual(d, ctx.month, id, v.actual);
      });
    },
    onDelete: r ? () => ctx.commit((d) => removeRecurring(d, r.id)) : null,
    deleteConfirm: `「${r?.name}」を削除しますか？今月の計算からも外れます。今月までは数えたいときは、「終わる月」を今月にしてください`,
  });
}

// クレカの引き落とし。今月とこれからの分だけを並べる
function billSection(ctx) {
  const list = ctx.data.bills.filter((b) => monthOf(b.date) >= ctx.month).sort((a, b) => a.date.localeCompare(b.date));
  return [
    h("p", { class: "sub" }, "引き落とされる月の「使えるお金」から引きます"),
    h("ul", { class: "rows" }, list.map((b) => h("li", {}, h("button", { type: "button", class: "row-button", onclick: () => openBill(ctx, b) },
      h("span", {}, b.name, h("small", {}, formatDate(b.date))),
      h("span", { class: "num" }, yen(-b.amount)))))),
    h("button", { type: "button", class: "plain wide", onclick: () => openBill(ctx, null) }, "引き落とし額を記録"),
  ];
}

export function openBill(ctx, b) {
  // 新しく入れるときは、前回と同じカードの次の月の日付を最初から入れておく
  const last = b ? null : [...ctx.data.bills].sort((x, y) => x.date.localeCompare(y.date)).at(-1);
  const next = last ? dateInMonth(shiftMonth(monthOf(last.date), 1), Number(last.date.slice(8))) : ctx.today;
  openForm({
    title: b ? "引き落としを直す" : "クレカの引き落とし",
    fields: [
      { name: "amount", label: "引き落とし額（円）", type: "yen", value: b?.amount },
      { name: "date", label: "引き落とし日", type: "date", value: b?.date ?? (next < `${ctx.month}-01` ? ctx.today : next), min: `${ctx.month}-01`, // 終わった月の数字は変えない
        hint: "この日がある月の使えるお金から引きます" },
      { name: "name", label: "カードの名前", type: "text", value: b?.name ?? last?.name ?? "クレカ" },
    ],
    onSave: (v) => {
      if (v.amount === 0) throw new Error("1円以上を入れてください");
      return ctx.commit((d) => saveBill(d, { id: b?.id, ...v }), `${Number(v.date.slice(5, 7))}月の引き落とし ${yen(v.amount)}を記録しました`);
    },
    onDelete: b ? () => ctx.commit((d) => removeBill(d, b.id), "引き落としを削除しました") : null,
    deleteConfirm: "この引き落としを削除しますか？",
  });
}

export function goalSection(ctx) {
  const { data, month } = ctx;
  return [...data.goals.map((g) => {
    const now = data.months[month].goals.find((x) => x.id === g.id);
    const rest = monthsToGoal(g);
    return h("section", { class: "card goal" },
      h("div", { class: "budget-top" }, h("strong", {}, g.name),
        h("button", { type: "button", class: "link", "aria-label": `${g.name}を直す`, onclick: () => openGoal(ctx, g) }, "直す")),
      goalBar(g),
      h("p", { class: "goal-num num" }, yen(g.saved), h("small", {}, ` / ${yen(g.target)}`)),
      h("p", {}, rest === 0 ? "目標に届きました" : rest === null ? "毎月の額を決めると、あと何か月かが出ます" : `毎月${yen(g.monthly)}で、あと${rest}か月`),
      now ? h("button", {
        type: "button",
        class: now.done ? "plain wide" : "primary wide",
        onclick: () => ctx.commit((d) => toggleSaved(d, month, g.id), now.done ? "貯金を取り消しました" : `${g.name}に${yen(now.amount)}貯まりました`),
      }, now.done ? `今月分は貯金済み（取り消す）` : `今月の${yen(now.amount)}を貯金した`) : null);
  }), h("button", { type: "button", class: "plain wide", onclick: () => openGoal(ctx, null) }, "目標を追加")];
}

// 目標は超えてもよいので、「使いすぎ」の色にはしない
function goalBar(g) {
  return bar(Math.min(g.saved, g.target), g.target, g.name);
}

function openGoal(ctx, g) {
  const done = g && ctx.data.months[ctx.month].goals.some((x) => x.id === g.id && x.done);
  openForm({
    title: g ? "目標を直す" : "目標を追加",
    fields: [
      { name: "name", label: "名前", type: "text", value: g?.name },
      { name: "target", label: "目標の額（円）", type: "yen", value: g?.target },
      { name: "saved", label: "いま貯まっている額（円）", type: "yen", value: g?.saved ?? 0 },
      { name: "monthly", label: "毎月貯める額（円）", type: "yen", value: g?.monthly, hint: "使えるお金から先に引いておきます" },
    ],
    onSave: (v) => ctx.commit((d) => saveGoal(d, { id: g?.id, ...v })),
    onDelete: g ? () => ctx.commit((d) => removeGoal(d, g.id)) : null,
    deleteConfirm: `「${g?.name}」を削除しますか？${done ? "今月貯金した分は、今月の計算に残ります。取り消したいときは、削除する前に「取り消す」を押してください" : ""}`,
  });
}
