// 「設定」の画面：バックアップと、すべて消す
import { h } from "../dom.js";
import { exportText, importText } from "../store.js";
import { createEmptyData } from "../model.js";
import { formatDate } from "../dates.js";

export function renderSettings(root, ctx) {
  const at = ctx.data.lastBackupAt;
  const box = h("div", { class: "backup-box" });
  // 画面を作り直すと書き出した文字が消えるので、作り直したあとの画面にもう一度出す
  const finish = (text, message) => {
    if (ctx.commit((d) => { d.lastBackupAt = ctx.today; })) showText(document.querySelector(".backup-box"), text, message);
  };

  const exportButton = h("button", {
    type: "button",
    class: "primary wide",
    onclick: async () => {
      const text = exportText(ctx.data);
      try {
        await navigator.clipboard.writeText(text);
        finish(text, "コピーしました。メモアプリなどに貼って保存してください");
      } catch {
        const area = showText(box, text, "下の文字を全部選んでコピーし、メモアプリなどに貼ってください");
        box.append(h("button", { type: "button", class: "plain wide", onclick: () => finish(text, "書き出しを記録しました") }, "コピーした"));
        area.focus();
        area.select();
      }
    },
  }, "書き出す");

  const area = h("textarea", { rows: 4, placeholder: "書き出した文字をここに貼る", "aria-label": "読み込む文字" });
  const error = h("p", { class: "status error", role: "alert", hidden: true }, "読み込めない形式です。書き出した文字を全部貼ってください");
  const importButton = h("button", {
    type: "button",
    class: "plain wide",
    onclick: () => {
      let data;
      try {
        data = importText(area.value.trim());
      } catch {
        error.hidden = false;
        return;
      }
      error.hidden = true;
      if (!confirm("今の記録をすべて、貼った内容に置きかえます。よろしいですか？")) return;
      if (ctx.replaceData(data)) alert("読み込みました");
    },
  }, "読み込む");

  root.append(
    h("h1", {}, "設定"),
    h("h2", {}, "バックアップ"),
    h("p", { class: "sub" }, "記録はこの iPhone の中だけにあります。ホーム画面のアイコンを消すと記録も消えるので、ときどき書き出しておきます。書き出した文字には金額がそのまま入っているので、人に見せないでください。"),
    h("p", {}, `最後の書き出し: ${at ? formatDate(at) : "まだしていません"}`),
    exportButton, box,
    h("h2", {}, "バックアップから戻す"),
    area, error, importButton,
    h("h2", {}, "すべて消す"),
    h("button", {
      type: "button",
      class: "link danger",
      onclick: () => {
        if (!confirm("登録した内容と記録をすべて消しますか？")) return;
        if (!confirm("元に戻せません。本当に消しますか？")) return;
        if (ctx.replaceData(createEmptyData(ctx.today))) ctx.go("home");
      },
    }, "登録と記録をすべて消す"));
}

function showText(box, text, message) {
  const area = h("textarea", { readOnly: true, rows: 4, value: text, "aria-label": "書き出した文字" });
  box.replaceChildren(h("p", { class: "status", role: "status" }, message), area);
  return area;
}
