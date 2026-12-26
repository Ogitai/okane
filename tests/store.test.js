import test from "node:test";
import assert from "node:assert/strict";
import { createEmptyData, saveRecurring, saveGoal, saveEntry, syncMonth } from "../js/model.js";
import { loadData, saveData, importText, exportText, needsBackup, STORAGE_KEY } from "../js/store.js";

const TODAY = "2026-12-25";
const fake = () => {
  const map = new Map();
  return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) };
};
function sample() {
  const d = createEmptyData(TODAY);
  saveRecurring(d, { name: "A", dir: "out", amount: 100, cycle: "yearly", month: 2, day: 31, endMonth: "2027-05" });
  saveRecurring(d, { name: "B", dir: "in", amount: 100, cycle: "monthly", day: 1 });
  saveGoal(d, { name: "G", target: 10, saved: 0, monthly: 1 });
  saveEntry(d, { date: TODAY, dir: "out", amount: 1, categoryId: d.categories[0].id, memo: "" });
  syncMonth(d, "2026-12");
  return d;
}

test("保存して読み直すと同じ", () => {
  const s = fake();
  const d = sample();
  saveData(s, d);
  assert.deepEqual(loadData(s, TODAY), d);
  assert.deepEqual(importText(exportText(d)), d);
});
test("壊れた記録は別の名前で残す", () => {
  const s = fake();
  s.setItem(STORAGE_KEY, "{こわれた");
  assert.equal(loadData(s, TODAY).entries.length, 0);
  assert.ok([...s.map.entries()].some(([k, v]) => k.startsWith("okane-broken-") && v === "{こわれた"));
});
test("形がおかしいものは読み込まない", () => {
  const cases = [
    (d) => { d.version = 2; },
    (d) => { d.entries[0].amount = "1"; },
    (d) => { d.entries[0].amount = -1; },
    (d) => { d.entries[0].date = "2026-13-40"; },
    (d) => { d.recurring[0].day = 40; },
    (d) => { d.recurring[0].month = null; },
    (d) => { d.goals[0].saved = null; },
    (d) => { d.categories = []; },
    (d) => { delete d.months["2026-12"].goals; },
    (d) => { d.months = {}; },
    (d) => { d.categories[0].icon = 5; },
  ];
  for (const change of cases) {
    const d = sample();
    change(d);
    assert.throws(() => importText(JSON.stringify(d)));
  }
  assert.throws(() => importText("[]"));
  assert.throws(() => importText("abc"));
});
test("30日書き出していなければ知らせる。空なら知らせない", () => {
  const d = sample();
  assert.equal(needsBackup(d, "2027-01-23"), false);
  assert.equal(needsBackup(d, "2027-01-24"), true);
  d.lastBackupAt = "2027-01-24";
  assert.equal(needsBackup(d, "2027-01-25"), false);
  const empty = createEmptyData(TODAY);
  assert.equal(needsBackup(empty, "2027-05-01"), false);
  empty.categories[0].budget = 1000; // 予算だけ決めた場合も知らせる
  assert.equal(needsBackup(empty, "2027-05-01"), true);
});
test("引き落としがなかった前の版の記録も読める", () => {
  const d = sample();
  delete d.bills;
  assert.deepEqual(importText(JSON.stringify(d)).bills, []);
  d.bills = [{ id: "a", name: "カード", date: "2026-12-27", amount: -1 }];
  assert.throws(() => importText(JSON.stringify(d)));
});
