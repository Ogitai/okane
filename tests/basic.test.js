import test from "node:test";
import assert from "node:assert/strict";
import { shiftMonth, dateInMonth, daysLeft, toDateStr } from "../js/dates.js";
import { parseYen, yen } from "../js/money.js";

test("月の移動は年をまたぐ", () => {
  assert.equal(shiftMonth("2026-12", 1), "2027-01");
  assert.equal(shiftMonth("2027-01", -1), "2026-12");
});
test("その月にない日は月末にする", () => {
  assert.equal(dateInMonth("2027-02", 31), "2027-02-28");
  assert.equal(dateInMonth("2028-02", 31), "2028-02-29");
  assert.equal(dateInMonth("2027-04", 31), "2027-04-30");
});
test("今日を含む残り日数", () => {
  assert.equal(daysLeft("2026-12-25"), 7);
  assert.equal(daysLeft("2026-12-31"), 1);
});
test("日付は現地の時刻で作る", () => {
  assert.equal(toDateStr(new Date(2026, 11, 25, 0, 5)), "2026-12-25");
});
test("金額の読み取り", () => {
  assert.equal(parseYen("1,200"), 1200);
  assert.equal(parseYen("１２００円"), 1200);
  assert.equal(parseYen("¥ 0"), 0);
  for (const bad of ["", "-5", "1.5", "abc", "1000000000"]) assert.equal(parseYen(bad), null);
});
test("金額の表示", () => {
  assert.equal(yen(12345), "12,345円");
  assert.equal(yen(-500), "-500円");
  assert.equal(yen(-0), "0円");
});
