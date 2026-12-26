// 保存・読み込み・バックアップ
import { createEmptyData } from "./model.js";
import { daysBetween, isDate, isMonth } from "./dates.js";
import { isYen } from "./money.js";

export const STORAGE_KEY = "okane-data-v1";

export function loadData(storage, today) {
  const raw = storage.getItem(STORAGE_KEY);
  if (raw === null) return createEmptyData(today);
  try {
    return importText(raw);
  } catch {
    storage.setItem("okane-broken-" + Date.now(), raw); // 読めない中身も消さずに残す
    return createEmptyData(today);
  }
}

export function saveData(storage, data) {
  storage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export const exportText = (data) => JSON.stringify(data);

export function importText(text) {
  let obj;
  try {
    obj = JSON.parse(text);
  } catch {
    throw new Error("読み込めない形式です");
  }
  if (isObj(obj)) obj.bills ??= []; // 前の版の記録には引き落としがない
  if (!isValid(obj)) throw new Error("読み込めない形式です");
  return obj;
}

// ---- 形の確認 ----
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const isStr = (v) => typeof v === "string";
const isDir = (v) => v === "in" || v === "out";
const isDay = (v) => Number.isInteger(v) && v >= 1 && v <= 31;
const isFlag = (v) => v === undefined || typeof v === "boolean";
const list = (v, check) => Array.isArray(v) && v.every((x) => isObj(x) && isStr(x.id) && x.id !== "" && check(x));

function isValid(d) {
  return isObj(d) && d.version === 1 && isDate(d.startedAt)
    && (d.lastBackupAt === null || isDate(d.lastBackupAt))
    && list(d.categories, (c) => isStr(c.name) && isYen(c.budget) && (c.icon === undefined || isStr(c.icon))) && d.categories.length > 0
    && list(d.recurring, (r) => isStr(r.name) && isDir(r.dir) && isYen(r.amount) && isDay(r.day) && isFlag(r.card)
      && (r.endMonth === null || isMonth(r.endMonth))
      && (r.cycle === "monthly" || (r.cycle === "yearly" && Number.isInteger(r.month) && r.month >= 1 && r.month <= 12)))
    && list(d.goals, (g) => isStr(g.name) && isYen(g.target) && isYen(g.saved) && isYen(g.monthly))
    && list(d.entries, (e) => isDate(e.date) && isDir(e.dir) && isYen(e.amount) && isStr(e.categoryName) && isStr(e.memo) && isFlag(e.card)
      && (e.categoryId === null || isStr(e.categoryId)))
    && list(d.bills, (b) => isStr(b.name) && isDate(b.date) && isYen(b.amount))
    && isObj(d.months) && Object.keys(d.months).length > 0
    && Object.entries(d.months).every(([ym, m]) => isMonth(ym) && isObj(m)
      && list(m.recurring, (r) => isStr(r.name) && isDir(r.dir) && isYen(r.amount) && isDay(r.day) && isFlag(r.card) && (r.actual === null || isYen(r.actual)))
      && list(m.goals, (g) => isStr(g.name) && isYen(g.amount) && typeof g.done === "boolean")
      && list(m.budgets, (b) => isStr(b.name) && isYen(b.amount)));
}

// 最後の書き出し（なければ使い始めた日）から30日たったら true
export function needsBackup(data, today) {
  const used = data.entries.length > 0 || data.bills.length > 0 || data.recurring.length > 0 || data.goals.length > 0 || data.categories.some((c) => c.budget > 0);
  if (!used) return false;
  return daysBetween(data.lastBackupAt ?? data.startedAt, today) >= 30;
}
