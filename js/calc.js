// 計算だけを集めたファイル（画面には触らない）
import { dateInMonth, daysLeft, lastDay, monthOf, shiftDate, shiftMonth } from "./dates.js";
import { BEFORE_ID, categoryName, entriesIn, isDue } from "./model.js";

const sum = (list, f) => list.reduce((total, x) => total + f(x), 0);
const amountOf = (r) => r.actual ?? r.amount; // 実際の額があればそれを、なければ見込みを使う

// その月のまとめ
export function monthSummary(data, ym) {
  const m = data.months[ym];
  const entries = entriesIn(data, ym);
  const out = entries.filter((e) => e.dir === "out");
  const income = sum(m.recurring.filter((r) => r.dir === "in"), amountOf)
    + sum(entries.filter((e) => e.dir === "in"), (e) => e.amount);
  const fixed = sum(m.recurring.filter((r) => r.dir === "out" && !r.card), amountOf);
  const bills = sum(data.bills.filter((b) => monthOf(b.date) === ym), (b) => b.amount);
  const saving = sum(m.goals, (g) => g.amount);
  const pending = sum(m.goals.filter((g) => !g.done), (g) => g.amount); // まだ貯金していない分
  const usable = income - fixed - bills - saving;
  const spent = sum(out.filter((e) => !e.card), (e) => e.amount);
  const cardSpent = sum(out.filter((e) => e.card), (e) => e.amount); // あとで引き落とされる分
  const left = usable - spent; // 貯金した場合に使えるお金
  return { income, fixed, bills, saving, pending, usable, spent, cardSpent, left, leftBeforeSaving: left + pending };
}

// 残りを、今日から月末までの日数で割る
export function perDay(left, today) {
  return Math.max(0, Math.floor(left / daysLeft(today)));
}

// 種類ごとの予算と使った額。予算にない種類（消した種類など）も、使っていれば出す
export function categoryRows(data, ym) {
  const rows = data.months[ym].budgets.map((b) => ({ id: b.id, name: categoryName(data, b.id, b.name), budget: b.amount, spent: 0 }));
  for (const e of entriesIn(data, ym)) {
    if (e.dir !== "out") continue;
    let row = rows.find((r) => r.id === e.categoryId);
    if (!row) {
      row = { id: e.categoryId, name: categoryName(data, e.categoryId, e.categoryName), budget: 0, spent: 0 };
      rows.push(row);
    }
    row.spent += e.amount;
  }
  return rows.map((r) => ({ ...r, left: r.budget - r.spent }));
}

// 1日〜月末の、日ごとの支出（泡のカレンダー用）。
// 「使い始める前の分」は何日分かの合計なので、1日の支出には入れない
export function dayTotals(data, ym) {
  const days = Array(lastDay(ym)).fill(0);
  for (const e of entriesIn(data, ym)) {
    if (e.dir === "out" && e.categoryId !== BEFORE_ID) days[Number(e.date.slice(8)) - 1] += e.amount;
  }
  return days;
}

// 1日にどのくらいまでなら使ってよいかの目安
export function dailyGuide(data, ym) {
  return Math.max(0, Math.floor(monthSummary(data, ym).usable / lastDay(ym)));
}

// まだ種類に分けていない額（マイナスなら分けすぎ）
export function unassigned(data, ym) {
  return monthSummary(data, ym).usable - sum(data.months[ym].budgets, (b) => b.amount);
}

// 今日から30日以内の、定期的に出入りするお金
export function upcoming(data, today) {
  const until = shiftDate(today, 30);
  const now = monthOf(today);
  const list = [];
  for (let ym = now; ym <= monthOf(until); ym = shiftMonth(ym, 1)) {
    for (const r of data.recurring) {
      if (r.card || !isDue(r, ym)) continue; // クレカで払うものは、引き落としのほうに出す
      const date = dateInMonth(ym, r.day);
      if (date < today || date > until) continue;
      const copy = ym === now ? data.months[ym].recurring.find((x) => x.id === r.id) : null;
      list.push({ id: r.id, date, name: r.name, dir: r.dir, amount: copy ? amountOf(copy) : r.amount });
    }
  }
  for (const b of data.bills) {
    if (b.date >= today && b.date <= until) list.push({ id: b.id, date: b.date, name: b.name, dir: "out", amount: b.amount });
  }
  return list.sort((a, b) => a.date.localeCompare(b.date));
}

// 目標まであと何か月か。0 は達成、null は毎月の額が0円で計算できない
export function monthsToGoal(g) {
  const rest = g.target - g.saved;
  if (rest <= 0) return 0;
  return g.monthly > 0 ? Math.ceil(rest / g.monthly) : null;
}

// 新しい方から count か月分の支出（古い月 → 新しい月の順）
export function monthTotals(data, count) {
  return Object.keys(data.months).sort().slice(-count).map((ym) => {
    const s = monthSummary(data, ym);
    return { ym, spent: s.spent + s.cardSpent };
  });
}
