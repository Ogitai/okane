// 「＋」を押すと下から出る、記録用の窓
import { h } from "../dom.js";
import { categoryBadge, icon } from "../icons.js";
import { openSheet } from "../form.js";
import { saveEntry } from "../model.js";
import { formatDate, shiftDate } from "../dates.js";
import { yen } from "../money.js";

const DIGITS = 8; // 99,999,999円まで

export function openQuick(ctx, firstDate) {
  let digits = "";
  let dir = "out";
  let categoryId = null;
  let card = false;
  let date = firstDate;

  const amount = h("output", { class: "quick-amount num", "aria-label": "金額" });
  const error = h("p", { class: "status error", role: "alert" });
  const press = (key) => {
    if (key === "back") digits = digits.slice(0, -1);
    else if (digits.length + key.length <= DIGITS) digits = String(Number(digits + key) || "");
    draw();
  };

  const dirs = [["out", "使った"], ["in", "臨時の収入"]].map(([value, label]) =>
    h("button", { type: "button", "data-value": value, onclick: () => { dir = value; draw(); } }, label));
  const cats = ctx.data.categories.map((c) =>
    h("button", { type: "button", class: "cat", "data-value": c.id, onclick: () => { categoryId = c.id; draw(); } }, categoryBadge(c), h("span", {}, c.name)));
  const catBox = h("div", { class: "cats", role: "group", "aria-label": "種類" }, cats);

  const dateInput = h("input", {
    type: "date", min: `${ctx.firstMonth}-01`, max: ctx.today, value: date, "aria-label": "日付",
    onchange: () => { if (dateInput.value) date = dateInput.value; draw(); },
  });
  const yesterday = shiftDate(ctx.today, -1);
  const days = [[ctx.today, "今日"], [yesterday, "昨日"]].filter(([d]) => d >= `${ctx.firstMonth}-01`).map(([d, label]) =>
    h("button", { type: "button", "data-value": d, onclick: () => { date = d; dateInput.value = d; draw(); } }, label));
  const memo = h("input", { type: "text", placeholder: "メモ（任意）", maxLength: 40, autocomplete: "off", "aria-label": "メモ" });

  const cardButton = h("button", { type: "button", onclick: () => { card = !card; draw(); } }, "クレカ払い");
  const cardNote = h("p", { class: "sub card-note" }, "引き落としの月に引くので、今月の残りは減りません");

  const pad = h("div", { class: "pad" }, ["1", "2", "3", "4", "5", "6", "7", "8", "9", "00", "0", "back"].map((k) =>
    h("button", { type: "button", class: "num", "aria-label": k === "back" ? "1文字消す" : null, onclick: () => press(k) }, k === "back" ? icon("back") : k)));

  function draw() {
    amount.replaceChildren(Number(digits).toLocaleString("ja-JP"), h("small", {}, "円"));
    amount.classList.toggle("zero", digits === "");
    dirs.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.value === dir)));
    cats.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.value === categoryId)));
    days.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.value === date)));
    catBox.hidden = cardButton.hidden = dir === "in";
    cardButton.setAttribute("aria-pressed", String(card));
    cardNote.hidden = dir === "in" || !card;
    error.textContent = "";
  }

  const dialog = openSheet("記録する", (close) => {
    const save = () => {
      const value = Number(digits);
      if (!value) { error.textContent = "金額を入れてください"; return; }
      if (dir === "out" && !categoryId) { error.textContent = "種類を選んでください"; return; }
      if (!dateInput.value || !dateInput.checkValidity()) { error.textContent = "日付は、使い始めた月から今日までで選んでください"; return; }
      const name = dir === "in" ? "臨時の収入" : ctx.data.categories.find((c) => c.id === categoryId).name;
      const ok = ctx.commit((d) => saveEntry(d, { date, dir, amount: value, categoryId, memo: memo.value.trim(), card }),
        `${name} ${yen(value)}を記録しました${date === ctx.today ? "" : `（${formatDate(date)}）`}`);
      if (!ok) return;
      close();
      ctx.go("home"); // 水が減るところを見せる（クレカ払いは減らない）
    };
    return [
      h("div", { class: "switch", role: "group", "aria-label": "使ったか入ったか" }, dirs),
      amount, catBox,
      h("div", { class: "quick-date" }, days, dateInput),
      h("div", { class: "quick-memo" }, memo, cardButton), cardNote, pad, error,
      h("button", { type: "button", class: "primary wide", onclick: save }, "保存"),
    ];
  });
  // Mac などのキーボードでも数字を打てるようにする
  dialog.addEventListener("keydown", (e) => {
    if (e.target instanceof HTMLInputElement) return;
    if (/^\d$/.test(e.key)) press(e.key);
    else if (e.key === "Backspace") press("back");
  });
  draw();
}
