// 最初の案内：入るお金 → 出ていくお金 → 貯金 → もう使った分 を1つずつ聞く
import { h } from "../dom.js";
import { goalSection, recurringSection } from "./plan.js";
import { hasBefore, openBefore } from "./record.js";

let step = 0;
const STEPS = [
  { title: "毎月入るお金は？", lead: "バイト代、奨学金、仕送りなどを足します。毎月変わるものは、だいたいの額で大丈夫です。", body: (ctx) => recurringSection(ctx, "in") },
  { title: "毎月出ていくお金は？", lead: "スマホ代、サブスク、定期代など、決まって出ていくものを足します。", body: (ctx) => recurringSection(ctx, "out") },
  { title: "貯めたいお金は？", lead: "毎月の額を決めると、使えるお金から先に取り分けます。なければ、そのまま次へ進めます。", body: (ctx) => goalSection(ctx) },
  {
    title: "もう使ったお金は？", lead: "今月ここまでに使った、だいたいの額を入れると、残りが実際の額に近づきます。",
    body: (ctx) => [h("button", { type: "button", class: "plain wide", disabled: hasBefore(ctx.data), onclick: () => openBefore(ctx) },
      hasBefore(ctx.data) ? "入力しました" : "今月使った額を入れる")],
  },
];

export function renderSetup(root, ctx) {
  const s = STEPS[step];
  const move = (n) => {
    step = n;
    if (step >= STEPS.length) {
      step = 0;
      ctx.go("home");
    } else ctx.go("setup");
  };
  root.append(
    h("div", { class: "setup-top" },
      h("span", {}, `${STEPS.length}つのうち${step + 1}つ目`),
      h("button", { type: "button", class: "link", onclick: () => move(STEPS.length) }, "あとで入れる")),
    h("h1", { class: "setup-title" }, s.title),
    h("p", { class: "sub" }, s.lead),
    ...s.body(ctx),
    h("div", { class: "setup-actions" },
      step > 0 ? h("button", { type: "button", class: "plain", onclick: () => move(step - 1) }, "戻る") : null,
      h("button", { type: "button", class: "primary", onclick: () => move(step + 1) }, step === STEPS.length - 1 ? "ホームを見る" : "次へ")));
}
