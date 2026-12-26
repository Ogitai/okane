// データの形と、その編集
//
// recurring … 定期的に入る・出るお金の「もと」
// goals     … 貯金の目標
// categories… 支出の種類と、毎月の予算
// entries   … 使ったお金・臨時の収入の記録
// bills     … クレカの引き落とし（引き落とす日と額）
// 定期と記録の card: true は「クレカで払う」の印。引き落としで引くので、二重には引かない。
// months    … 月ごとの写し。終わった月の数字が変わらないように、
//             その月の定期・貯金・予算をコピーして残しておく。
import { monthOf, shiftMonth } from "./dates.js";

const newId = () => crypto.randomUUID();
export const BEFORE_ID = "before"; // 「使い始める前の分」の印

export function createEmptyData(today) {
  const data = {
    version: 1,
    startedAt: today,
    lastBackupAt: null,
    categories: ["食費", "日用品", "交通", "遊び", "その他"].map((name) => ({ id: newId(), name, budget: 0 })),
    recurring: [],
    goals: [],
    entries: [],
    bills: [],
    months: {},
  };
  ensureMonths(data, today);
  return data;
}

// ---- 月ごとの写し ----

export function isDue(r, ym) {
  if (r.endMonth && ym > r.endMonth) return false;
  return r.cycle === "monthly" || r.month === Number(ym.slice(5));
}

function buildMonth(data, ym) {
  return {
    recurring: data.recurring
      .filter((r) => isDue(r, ym))
      .map((r) => ({ id: r.id, name: r.name, dir: r.dir, amount: r.amount, day: r.day, card: r.card === true, actual: null })),
    goals: data.goals
      .map((g) => ({ id: g.id, name: g.name, amount: Math.min(g.monthly, Math.max(0, g.target - g.saved)), done: false }))
      .filter((g) => g.amount > 0),
    budgets: data.categories.map((c) => ({ id: c.id, name: c.name, amount: c.budget })),
  };
}

export const firstMonth = (data) => Object.keys(data.months).sort()[0];

// 使い始めた月から今月まで、まだない月の写しを作る
export function ensureMonths(data, today) {
  const now = monthOf(today);
  let ym = firstMonth(data) ?? now;
  if (ym > now) ym = now;
  for (; ym <= now; ym = shiftMonth(ym, 1)) {
    if (!data.months[ym]) data.months[ym] = buildMonth(data, ym);
  }
}

// 今月の写しを作り直す（実際の額と「貯金した」は引きつぐ）
export function syncMonth(data, ym) {
  const old = data.months[ym];
  const next = buildMonth(data, ym);
  for (const r of next.recurring) {
    r.actual = old.recurring.find((o) => o.id === r.id)?.actual ?? null;
  }
  // もう貯金した分は、目標を直しても消しても、今月の数字として残す
  const done = old.goals.filter((g) => g.done);
  next.goals = [...done, ...next.goals.filter((g) => !done.some((o) => o.id === g.id))];
  data.months[ym] = next;
}

// ---- 追加と変更（id があれば変更、なければ追加） ----

function put(list, item) {
  const i = list.findIndex((x) => x.id === item.id);
  if (i >= 0) list[i] = item;
  else list.push(item);
  return item.id;
}

export function saveRecurring(data, r) {
  return put(data.recurring, {
    id: r.id ?? newId(), name: r.name, dir: r.dir, amount: r.amount, cycle: r.cycle,
    day: r.day, month: r.cycle === "yearly" ? r.month : null, endMonth: r.endMonth ?? null, card: r.dir === "out" && r.card === true,
  });
}
export function removeRecurring(data, id) {
  data.recurring = data.recurring.filter((r) => r.id !== id);
}
export function setActual(data, ym, id, amount) {
  const r = data.months[ym].recurring.find((x) => x.id === id);
  if (r) r.actual = amount;
}

export function saveGoal(data, g) {
  return put(data.goals, { id: g.id ?? newId(), name: g.name, target: g.target, saved: g.saved, monthly: g.monthly });
}
export function removeGoal(data, id) {
  data.goals = data.goals.filter((g) => g.id !== id);
}
// 「貯金した」を付ける・取り消す
export function toggleSaved(data, ym, id) {
  const m = data.months[ym].goals.find((x) => x.id === id);
  const goal = data.goals.find((x) => x.id === id);
  if (!m || !goal) return;
  m.done = !m.done;
  goal.saved = Math.max(0, goal.saved + (m.done ? m.amount : -m.amount));
}

export function addCategory(data, name) {
  const id = newId();
  data.categories.push({ id, name, budget: 0 });
  return id;
}
export function renameCategory(data, id, name) {
  const c = data.categories.find((x) => x.id === id);
  if (c) c.name = name;
}
// 種類の絵。前のデータには icon がないので、そのときは名前から決める
const ICON_BY_NAME = { 食費: "food", 日用品: "daily", 交通: "train", 遊び: "play" };
export const iconOf = (c) => c?.icon ?? ICON_BY_NAME[c?.name] ?? "other";
export function setIcon(data, id, icon) {
  const c = data.categories.find((x) => x.id === id);
  if (c) c.icon = icon;
}
export function setBudget(data, id, amount) {
  const c = data.categories.find((x) => x.id === id);
  if (c) c.budget = amount;
}
// 支出を入れるときに困るので、最後の1つは消さない
export function removeCategory(data, id) {
  if (data.categories.length <= 1) return false;
  data.categories = data.categories.filter((c) => c.id !== id);
  return true;
}

export function saveEntry(data, e) {
  const old = data.entries.find((x) => x.id === e.id);
  const cat = data.categories.find((c) => c.id === e.categoryId);
  return put(data.entries, {
    id: e.id ?? newId(), date: e.date, dir: e.dir, amount: e.amount,
    categoryId: e.dir === "in" ? null : e.categoryId,
    categoryName: e.dir === "in" ? "臨時の収入" : e.categoryId === BEFORE_ID ? "使い始める前の分" : cat?.name ?? old?.categoryName ?? "その他",
    memo: e.memo ?? "",
    card: e.dir === "out" && e.card === true,
  });
}
export function removeEntry(data, id) {
  data.entries = data.entries.filter((e) => e.id !== id);
}

export function saveBill(data, b) {
  return put(data.bills, { id: b.id ?? newId(), name: b.name, date: b.date, amount: b.amount });
}
export function removeBill(data, id) {
  data.bills = data.bills.filter((b) => b.id !== id);
}

// 種類の名前。今もある種類なら今の名前、消した種類なら記録したときの名前
export function categoryName(data, id, fallback) {
  return data.categories.find((c) => c.id === id)?.name ?? fallback;
}

export function entriesIn(data, ym) {
  return data.entries.filter((e) => monthOf(e.date) === ym);
}

