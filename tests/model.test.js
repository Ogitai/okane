import test from "node:test";
import assert from "node:assert/strict";
import * as m from "../js/model.js";
import { monthSummary, perDay, categoryRows, upcoming, monthsToGoal, monthTotals, dayTotals, dailyGuide } from "../js/calc.js";

const TODAY = "2026-12-25";
const YM = "2026-12";
function base() {
  const d = m.createEmptyData(TODAY);
  m.saveRecurring(d, { name: "収入A", dir: "in", amount: 60000, cycle: "monthly", day: 25 });
  m.saveRecurring(d, { name: "収入B", dir: "in", amount: 50000, cycle: "monthly", day: 11 });
  m.saveRecurring(d, { name: "固定A", dir: "out", amount: 15000, cycle: "monthly", day: 31 });
  m.saveGoal(d, { name: "目標A", target: 100000, saved: 0, monthly: 20000 });
  m.syncMonth(d, YM);
  return d;
}
const cat = (d, i = 0) => d.categories[i].id;

test("使えるお金 = 入る − 固定費 − 貯金", () => {
  const d = base();
  m.saveEntry(d, { date: TODAY, dir: "out", amount: 5000, categoryId: cat(d), memo: "" });
  const s = monthSummary(d, YM);
  assert.deepEqual([s.income, s.fixed, s.saving, s.usable, s.spent, s.left], [110000, 15000, 20000, 75000, 5000, 70000]);
  assert.equal(perDay(s.left, TODAY), 10000);
});
test("臨時の収入は入るお金に足す", () => {
  const d = base();
  m.saveEntry(d, { date: TODAY, dir: "in", amount: 3000, categoryId: null, memo: "" });
  assert.equal(monthSummary(d, YM).income, 113000);
});
test("使いすぎたら1日あたりは0円", () => {
  assert.equal(perDay(-100, TODAY), 0);
});
test("何も登録がなければ全部0", () => {
  const s = monthSummary(m.createEmptyData(TODAY), YM);
  assert.equal(s.usable, 0);
  assert.equal(s.left, 0);
});
test("今月だけ実際の額に直せて、来月は見込みに戻る", () => {
  const d = base();
  m.setActual(d, YM, d.recurring[0].id, 45000);
  m.syncMonth(d, YM);
  assert.equal(monthSummary(d, YM).income, 95000);
  m.ensureMonths(d, "2027-01-01");
  assert.equal(monthSummary(d, "2027-01").income, 110000);
});
test("毎年のものは払う月だけ数え、終わる月のあとは数えない", () => {
  const d = m.createEmptyData(TODAY);
  m.saveRecurring(d, { name: "年", dir: "out", amount: 6000, cycle: "yearly", month: 1, day: 5 });
  m.saveRecurring(d, { name: "月", dir: "out", amount: 500, cycle: "monthly", day: 5, endMonth: "2027-01" });
  m.syncMonth(d, YM);
  m.ensureMonths(d, "2027-02-01");
  assert.equal(monthSummary(d, YM).fixed, 500);
  assert.equal(monthSummary(d, "2027-01").fixed, 6500);
  assert.equal(monthSummary(d, "2027-02").fixed, 0);
});
test("抜けた月も作り、あとで定期を変えても過去は変わらない", () => {
  const d = base();
  m.ensureMonths(d, "2027-03-10");
  assert.deepEqual(Object.keys(d.months).sort(), ["2026-12", "2027-01", "2027-02", "2027-03"]);
  m.saveRecurring(d, { ...d.recurring[2], amount: 99 });
  m.removeRecurring(d, d.recurring[0].id);
  m.setBudget(d, cat(d), 1234);
  m.syncMonth(d, "2027-03");
  assert.equal(monthSummary(d, "2027-02").fixed, 15000);
  assert.equal(monthSummary(d, "2027-02").income, 110000);
  assert.equal(monthSummary(d, "2027-03").fixed, 99);
  assert.equal(categoryRows(d, "2027-02")[0].budget, 0);
  assert.equal(categoryRows(d, "2027-03")[0].budget, 1234);
});
test("貯金した → 目標を直す・消しても今月の分は残り、取り消すと戻る", () => {
  const d = base();
  const id = d.goals[0].id;
  m.toggleSaved(d, YM, id);
  assert.equal(d.goals[0].saved, 20000);
  m.saveGoal(d, { ...d.goals[0], monthly: 5000 });
  m.syncMonth(d, YM);
  assert.equal(monthSummary(d, YM).saving, 20000);
  m.toggleSaved(d, YM, id);
  m.syncMonth(d, YM);
  assert.equal(d.goals[0].saved, 0);
  assert.equal(monthSummary(d, YM).saving, 5000);
  m.toggleSaved(d, YM, id);
  m.removeGoal(d, id);
  m.syncMonth(d, YM);
  assert.equal(monthSummary(d, YM).saving, 5000);
});
test("貯金は目標をこえて引かない", () => {
  const d = m.createEmptyData(TODAY);
  m.saveGoal(d, { name: "x", target: 10000, saved: 9000, monthly: 5000 });
  m.syncMonth(d, YM);
  assert.equal(monthSummary(d, YM).saving, 1000);
});
test("あと何か月", () => {
  assert.equal(monthsToGoal({ target: 100000, saved: 5000, monthly: 20000 }), 5);
  assert.equal(monthsToGoal({ target: 100, saved: 100, monthly: 0 }), 0);
  assert.equal(monthsToGoal({ target: 100, saved: 0, monthly: 0 }), null);
});
test("種類を消しても支出は元の名前で残る。最後の1つは消せない", () => {
  const d = base();
  const name = d.categories[0].name;
  m.saveEntry(d, { date: TODAY, dir: "out", amount: 700, categoryId: cat(d), memo: "" });
  m.removeCategory(d, cat(d));
  m.syncMonth(d, YM);
  const row = categoryRows(d, YM).find((r) => r.name === name);
  assert.deepEqual([row.budget, row.spent], [0, 700]);
  while (d.categories.length > 1) m.removeCategory(d, cat(d));
  assert.equal(m.removeCategory(d, cat(d)), false);
});
test("記録を直す・消す", () => {
  const d = base();
  const id = m.saveEntry(d, { date: TODAY, dir: "out", amount: 700, categoryId: cat(d), memo: "" });
  m.saveEntry(d, { id, date: "2026-12-20", dir: "out", amount: 800, categoryId: cat(d, 1), memo: "a" });
  assert.equal(d.entries.length, 1);
  assert.equal(monthSummary(d, YM).spent, 800);
  m.removeEntry(d, id);
  assert.equal(monthSummary(d, YM).spent, 0);
});
test("30日以内の予定は日付順で、月末と実際の額に合わせる", () => {
  const d = base();
  m.setActual(d, YM, d.recurring[0].id, 45000);
  const list = upcoming(d, TODAY);
  assert.deepEqual(list.map((u) => [u.date, u.amount]), [
    ["2026-12-25", 45000], ["2026-12-31", 15000], ["2027-01-11", 50000],
  ]);
});
test("月ごとの支出", () => {
  const d = base();
  m.saveEntry(d, { date: TODAY, dir: "out", amount: 700, categoryId: cat(d), memo: "" });
  m.ensureMonths(d, "2027-01-02");
  assert.deepEqual(monthTotals(d, 6), [{ ym: "2026-12", spent: 700 }, { ym: "2027-01", spent: 0 }]);
});
test("日ごとの支出。使い始める前の分と収入は入れない", () => {
  const d = base();
  m.saveEntry(d, { date: "2026-12-03", dir: "out", amount: 700, categoryId: cat(d), memo: "" });
  m.saveEntry(d, { date: "2026-12-03", dir: "out", amount: 300, categoryId: cat(d, 1), memo: "" });
  m.saveEntry(d, { date: "2026-12-03", dir: "in", amount: 9000, categoryId: null, memo: "" });
  m.saveEntry(d, { date: "2026-12-01", dir: "out", amount: 5000, categoryId: m.BEFORE_ID, memo: "" });
  const days = dayTotals(d, YM);
  assert.equal(days.length, 31);
  assert.deepEqual([days[0], days[2], days[3]], [0, 1000, 0]);
});
test("1日の目安 = 使えるお金 ÷ その月の日数。マイナスなら0", () => {
  assert.equal(dailyGuide(base(), YM), 2419); // 75000 ÷ 31
  assert.equal(dailyGuide(m.createEmptyData(TODAY), YM), 0);
});
test("種類の絵：前からあるデータは名前で決め、選び直せる", () => {
  const d = base();
  delete d.categories[0].icon;
  assert.equal(m.iconOf(d.categories[0]), "food");
  assert.equal(m.iconOf({ name: "知らない種類" }), "other");
  assert.equal(m.iconOf({ name: "食費", icon: "cafe" }), "cafe");
  m.setIcon(d, cat(d), "cafe");
  assert.equal(m.iconOf(d.categories[0]), "cafe");
});
test("貯金の前とあと、2つの残りを出す。「貯金した」を押すと同じになる", () => {
  const d = base();
  m.saveEntry(d, { date: TODAY, dir: "out", amount: 5000, categoryId: cat(d), memo: "" });
  let s = monthSummary(d, YM);
  assert.deepEqual([s.leftBeforeSaving, s.left, s.pending], [90000, 70000, 20000]);
  m.toggleSaved(d, YM, d.goals[0].id);
  s = monthSummary(d, YM);
  assert.deepEqual([s.leftBeforeSaving, s.left, s.pending], [70000, 70000, 0]);
});
test("クレカの引き落としは、引き落とす月の使えるお金から引く", () => {
  const d = base();
  const id = m.saveBill(d, { name: "カードA", date: "2026-12-27", amount: 12000 });
  m.saveBill(d, { name: "カードA", date: "2027-01-27", amount: 8000 });
  assert.deepEqual([monthSummary(d, YM).bills, monthSummary(d, YM).usable], [12000, 63000]);
  m.ensureMonths(d, "2027-01-05");
  assert.equal(monthSummary(d, "2027-01").bills, 8000);
  m.saveBill(d, { id, name: "カードA", date: "2026-12-27", amount: 10000 });
  assert.equal(monthSummary(d, YM).bills, 10000);
  m.removeBill(d, id);
  assert.equal(monthSummary(d, YM).bills, 0);
  assert.equal(d.bills.length, 1);
});
test("クレカ払いの支出は残りから引かず、泡・予算・月の合計には入れる", () => {
  const d = base();
  m.saveEntry(d, { date: TODAY, dir: "out", amount: 3000, categoryId: cat(d), memo: "", card: true });
  const s = monthSummary(d, YM);
  assert.deepEqual([s.spent, s.cardSpent, s.left], [0, 3000, 75000]);
  assert.equal(dayTotals(d, YM)[24], 3000);
  assert.equal(categoryRows(d, YM)[0].spent, 3000);
  assert.equal(monthTotals(d, 1)[0].spent, 3000);
});
test("クレカで払う定期は、引き落としに入るので固定費から引かない", () => {
  const d = base();
  m.saveRecurring(d, { ...d.recurring[2], card: true });
  m.syncMonth(d, YM);
  assert.equal(monthSummary(d, YM).fixed, 0);
  assert.equal(upcoming(d, TODAY).some((u) => u.name === "固定A"), false);
});
test("引き落としも30日以内の予定に出す", () => {
  const d = base();
  m.saveBill(d, { name: "カードA", date: "2027-01-10", amount: 8000 });
  m.saveBill(d, { name: "カードA", date: "2026-12-10", amount: 1 });
  assert.deepEqual(upcoming(d, TODAY).filter((u) => u.name === "カードA").map((u) => [u.date, u.dir, u.amount]), [["2027-01-10", "out", 8000]]);
});
