// ホーム画面のアイコン（PNG）を作るスクリプト
// 使い方: node tools/make-icons.mjs  →  icons/icon-180.png と icons/icon-512.png ができる
// 元の絵は icons/icon.svg。Google Chrome の「画面を開かずに動かすモード」（headless）で
// その絵を表示して、ちょうどの大きさで写真（スクリーンショット）をとる。
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const chrome = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const svg = readFileSync(path.join(root, "icons", "icon.svg"), "utf8");

for (const size of [180, 512]) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "okane-icon-"));
  const html = path.join(dir, "icon.html");
  writeFileSync(
    html,
    `<!doctype html><html><body style="margin:0;overflow:hidden">` +
      svg.replace("<svg ", `<svg width="${size}" height="${size}" style="display:block" `) +
      `</body></html>`,
  );
  const out = path.join(root, "icons", `icon-${size}.png`);
  execFileSync(chrome, [
    "--headless",
    "--disable-gpu",
    "--hide-scrollbars",
    "--force-device-scale-factor=1",
    `--window-size=${size},${size}`,
    `--screenshot=${out}`,
    "file://" + html,
  ], { stdio: "ignore" });
  rmSync(dir, { recursive: true, force: true });
  console.log("wrote", path.relative(root, out));
}
