// アプリ全体のまとめ役
// データを読み込み、どの画面を出すかを決めて、各画面に必要なもの（ctx）を渡す。
import { loadData, saveData } from "./store.js";
import { ensureMonths, firstMonth, syncMonth } from "./model.js";
import { monthOf, shiftMonth, toDateStr } from "./dates.js";
import { renderHome } from "./views/home.js";
import { renderRecord } from "./views/record.js";
import { renderBudget } from "./views/budget.js";
import { renderPlan } from "./views/plan.js";
import { renderSetup } from "./views/setup.js";
import { openQuick } from "./views/quick.js";
import { toast } from "./form.js";
import { icon } from "./icons.js";
import { renderSettings } from "./views/settings.js";

const main = document.getElementById("main");
const tabButtons = document.querySelectorAll("[data-tab]");
const views = { home: renderHome, record: renderRecord, budget: renderBudget, plan: renderPlan, settings: renderSettings, setup: renderSetup };

const today = () => toDateStr(new Date());
const state = { data: loadData(localStorage, today()), tab: "home", viewMonth: monthOf(today()), day: today() };

function store(data) {
  try {
    saveData(localStorage, data);
    return true;
  } catch {
    alert("保存できませんでした。入力した内容は残しています");
    return false;
  }
}

const ctx = {
  get data() { return state.data; },
  get today() { return today(); },
  get month() { return monthOf(today()); },
  get viewMonth() { return state.viewMonth; },
  get firstMonth() { return firstMonth(state.data); },
  moveMonth(n) {
    state.viewMonth = shiftMonth(state.viewMonth, n);
    render();
  },
  go(tab) {
    checkDay();
    state.tab = tab;
    state.viewMonth = monthOf(today());
    render();
    window.scrollTo(0, 0);
  },
  // データを変えるときは必ずここを通す。
  // 写しを変えてから保存し、保存できたときだけ本物と入れかえる（失敗したら何も変わらない）。
  commit(change, message) {
    const draft = structuredClone(state.data);
    ensureMonths(draft, today());
    change(draft);
    syncMonth(draft, monthOf(today()));
    if (!ctx.replaceData(draft)) return false;
    if (message) toast(message);
    return true;
  },
  replaceData(data) {
    ensureMonths(data, today());
    if (!store(data)) return false;
    state.data = data;
    if (state.viewMonth < firstMonth(data)) state.viewMonth = monthOf(today());
    render();
    return true;
  },
};

function render() {
  main.replaceChildren();
  document.body.dataset.view = state.tab;
  for (const b of tabButtons) b.setAttribute("aria-current", b.dataset.tab === state.tab ? "page" : "false");
  views[state.tab](main, ctx);
}

document.querySelectorAll(".tabs [data-icon]").forEach((b) => b.prepend(icon(b.dataset.icon)));
document.getElementById("add").addEventListener("click", () => {
  checkDay();
  openQuick(ctx, ctx.today);
});
for (const b of tabButtons) b.addEventListener("click", () => ctx.go(b.dataset.tab));

// 開いたまま日付が変わったら、新しい月の写しを作ってから計算し直す
function checkDay() {
  if (state.day === today()) return;
  state.day = today();
  state.viewMonth = monthOf(state.day);
  ctx.replaceData(structuredClone(state.data));
}
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") checkDay();
});

ctx.replaceData(state.data);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
