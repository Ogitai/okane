// 入力用の小さな窓（ダイアログ）と、金額の棒
import { h } from "./dom.js";
import { parseYen, yen } from "./money.js";

// fields: [{ name, label, type, value, options, optional, hint, showIf }]
//   type … "text" | "yen" | "date" | "month" | "select"
//   showIf(values) が false の欄は隠して、値は null にする
// onSave(values) が false を返したら（保存できなかったら）窓を閉じず、入力を残す
export function openForm({ title, fields, onSave, onDelete, deleteText, deleteConfirm }) {
  const inputs = {};
  const rows = {};
  const error = h("p", { class: "status error", role: "alert", hidden: true });

  for (const f of fields) {
    const id = `f-${f.name}`;
    if (f.type === "select") {
      inputs[f.name] = h("select", { id }, f.options.map(([value, label]) => h("option", { value }, label)));
      inputs[f.name].value = String(f.value);
    } else {
      inputs[f.name] = h("input", {
        id,
        type: f.type === "yen" ? "text" : f.type,
        inputMode: f.type === "yen" ? "numeric" : null,
        autocomplete: "off",
        maxLength: f.type === "text" ? 40 : null,
        min: f.min, max: f.max,
        value: f.value ?? "",
      });
    }
    rows[f.name] = h("div", { class: "form-row" },
      h("label", { for: id }, f.label), inputs[f.name],
      f.hint ? h("p", { class: "sub" }, f.hint) : null);
  }

  const raw = () => Object.fromEntries(fields.map((f) => [f.name, inputs[f.name].value]));
  const shown = (f) => !f.showIf || f.showIf(raw());
  const refresh = () => fields.forEach((f) => { rows[f.name].hidden = !shown(f); });

  function read() {
    const values = {};
    for (const f of fields) {
      const text = inputs[f.name].value.trim();
      if (!shown(f) || (text === "" && f.optional)) {
        values[f.name] = null;
        continue;
      }
      if (text === "") throw new Error(`「${f.label}」を入れてください`);
      if (!inputs[f.name].checkValidity()) throw new Error(`「${f.label}」を確かめてください`);
      values[f.name] = f.type === "yen" ? parseYen(text) : text;
      if (values[f.name] === null) throw new Error(`「${f.label}」は0以上の整数で入れてください`);
    }
    return values;
  }

  const dialog = h("dialog", { class: "sheet", "aria-label": title },
    h("form", {
      noValidate: true,
      oninput: refresh,
      onsubmit: (e) => {
        e.preventDefault();
        try {
          const values = read();
          if (onSave(values) !== false) dialog.close();
        } catch (err) {
          error.textContent = err.message;
          error.hidden = false;
        }
      },
    },
    h("h2", {}, title),
    fields.map((f) => rows[f.name]),
    error,
    h("div", { class: "form-actions" },
      h("button", { type: "button", class: "plain", onclick: () => dialog.close() }, "やめる"),
      h("button", { type: "submit", class: "primary" }, "保存")),
    onDelete ? h("button", {
      type: "button",
      class: "link danger",
      onclick: () => {
        if (confirm(deleteConfirm) && onDelete() !== false) dialog.close();
      },
    }, deleteText ?? "削除する") : null));
  refresh();
  dialog.addEventListener("close", () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
}

// 使った割合の棒。予算を超えたら色を変える
export function bar(used, total, label) {
  const ratio = total > 0 ? used / total : used > 0 ? 1 : 0;
  const over = used > total;
  const fill = h("div", { class: over ? "bar-fill over" : "bar-fill" });
  fill.style.width = `${Math.min(100, Math.max(0, ratio * 100))}%`;
  return h("div", { class: "bar", role: "img", "aria-label": `${label} ${yen(total)}のうち${yen(used)}` }, fill);
}

// 月を切りかえる見出し
export function monthHead(ctx, label) {
  return h("div", { class: "month-head" },
    h("button", { type: "button", class: "nav", "aria-label": "前の月", disabled: ctx.viewMonth <= ctx.firstMonth, onclick: () => ctx.moveMonth(-1) }, "‹"),
    h("h1", {}, label),
    h("button", { type: "button", class: "nav", "aria-label": "次の月", disabled: ctx.viewMonth >= ctx.month, onclick: () => ctx.moveMonth(1) }, "›"));
}
