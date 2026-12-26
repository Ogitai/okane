// 「定期と貯金」の画面
import { h } from "../dom.js";
import { bar, openForm } from "../form.js";
import { monthsToGoal } from "../calc.js";
import { removeGoal, removeRecurring, saveGoal, saveRecurring, setActual, toggleSaved } from "../model.js";
import { formatMonth } from "../dates.js";
import { yen } from "../money.js";

const range = (n) => Array.from({ length: n }, (_, i) => i + 1);

export function renderPlan(root, ctx) {
  root.append(h("h1", {}, "定期と貯金"));
  renderRecurring(root, ctx, "in", "入るお金", "バイト代、奨学金、仕送りなど");
  renderRecurring(root, ctx, "out", "出ていくお金", "サブスク、スマホ代、定期代など");
  renderGoals(root, ctx);
}

function renderRecurring(root, ctx, dir, title, example) {
  const list = ctx.data.recurring.filter((r) => r.dir === dir);
  root.append(h("h2", {}, title));
  if (list.length === 0) root.append(h("p", { class: "sub" }, `例: ${example}`));
  root.append(h("ul", { class: "rows" }, list.map((r) => {
    const now = ctx.data.months[ctx.month].recurring.find((x) => x.id === r.id);
    const when = `${r.cycle === "yearly" ? `毎年${r.month}月` : "毎月"}${r.day}日`;
    const notes = [when, r.endMonth ? `${formatMonth(r.endMonth)}まで` : null, now && now.actual !== null ? `今月は${yen(now.actual)}` : null];
    return h("li", {}, h("button", { type: "button", class: "row-button", onclick: () => openRecurring(ctx, dir, r) },
      h("span", {}, r.name, h("small", { class: "memo" }, notes.filter(Boolean).join("・"))),
      h("span", { class: dir === "in" ? "num in" : "num" }, (dir === "in" ? "+" : "-") + yen(r.amount))));
  })));
  root.append(h("button", { type: "button", class: "plain wide", onclick: () => openRecurring(ctx, dir, null) }, `＋ ${title}を追加`));
}

function openRecurring(ctx, dir, r) {
  const now = r && ctx.data.months[ctx.month].recurring.find((x) => x.id === r.id);
  openForm({
    title: `${dir === "in" ? "入るお金" : "出ていくお金"}を${r ? "直す" : "追加"}`,
    fields: [
      { name: "name", label: "名前", type: "text", value: r?.name },
      { name: "amount", label: "金額（円）", type: "yen", value: r?.amount, hint: dir === "in" ? "毎月変わるものは、だいたいの額を入れます" : null },
      ...(now ? [{ name: "actual", label: "今月だけの実際の額（円）", type: "yen", value: now.actual, optional: true, hint: "空のままなら、上の金額で計算します" }] : []),
      { name: "cycle", label: "くり返し", type: "select", value: r?.cycle ?? "monthly", options: [["monthly", "毎月"], ["yearly", "毎年"]] },
      { name: "month", label: "月", type: "select", value: r?.month ?? Number(ctx.month.slice(5)), options: range(12).map((m) => [m, `${m}月`]), showIf: (v) => v.cycle === "yearly" },
      { name: "day", label: "日にち", type: "select", value: r?.day ?? 1, options: range(31).map((d) => [d, `${d}日`]), hint: "その日がない月は、月末の日になります" },
      { name: "endMonth", label: "終わる月（決まっていれば）", type: "month", value: r?.endMonth, optional: true },
    ],
    onSave: (v) => {
      if (v.endMonth && !/^\d{4}-(0[1-9]|1[0-2])$/.test(v.endMonth)) throw new Error("「終わる月」は 2027-03 のように入れてください");
      return ctx.commit((d) => {
        const id = saveRecurring(d, { id: r?.id, name: v.name, dir, amount: v.amount, cycle: v.cycle, day: Number(v.day), month: v.month ? Number(v.month) : null, endMonth: v.endMonth });
        if (now) setActual(d, ctx.month, id, v.actual);
      });
    },
    onDelete: r ? () => ctx.commit((d) => removeRecurring(d, r.id)) : null,
    deleteConfirm: `「${r?.name}」を削除しますか？今月の計算からも外れます。今月までは数えたいときは、「終わる月」を今月にしてください`,
  });
}

function renderGoals(root, ctx) {
  const { data, month } = ctx;
  root.append(h("h2", {}, "貯金の目標"));
  if (data.goals.length === 0) root.append(h("p", { class: "sub" }, "例: 旅行、パソコン、もしものときのお金"));
  root.append(...data.goals.map((g) => {
    const now = data.months[month].goals.find((x) => x.id === g.id);
    const rest = monthsToGoal(g);
    return h("section", { class: "card goal" },
      h("div", { class: "budget-top" }, h("strong", {}, g.name),
        h("button", { type: "button", class: "link", "aria-label": `${g.name}を直す`, onclick: () => openGoal(ctx, g) }, "直す")),
      goalBar(g),
      h("p", { class: "sub" }, `${yen(g.saved)} / ${yen(g.target)}`),
      h("p", {}, rest === 0 ? "目標に届きました" : rest === null ? "毎月の額を決めると、あと何か月かが出ます" : `毎月${yen(g.monthly)}で、あと${rest}か月`),
      now ? h("button", {
        type: "button",
        class: now.done ? "plain wide" : "primary wide",
        onclick: () => ctx.commit((d) => toggleSaved(d, month, g.id)),
      }, now.done ? `今月分は貯金済み（取り消す）` : `今月の${yen(now.amount)}を貯金した`) : null);
  }));
  root.append(h("button", { type: "button", class: "plain wide", onclick: () => openGoal(ctx, null) }, "＋ 目標を追加"));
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
