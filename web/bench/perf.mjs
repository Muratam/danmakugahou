// 計算の計測。web/ で動かす: node bench/perf.mjs [出力の .md]
// 時間・層の数・状態の数・選択肢の数・メモリ（heapUsed と arrayBuffers の差）の表を、標準出力かファイルに出す。
import { writeFileSync } from "node:fs";
import { createServer } from "vite";

// src/ の TypeScript をそのまま読むために Vite を使う（待ち受けはしない）
const vite = await createServer({ configFile: false, logLevel: "error", appType: "custom", server: { middlewareMode: true, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } });
try {
  const { solveCapture, solveEdit } = await vite.ssrLoadModule("/src/engine/api.ts");
  const { CHARAS } = await vite.ssrLoadModule("/src/engine/charas.ts");

  const lv8 = CHARAS.filter((c) => c.level === 8).map((c) => c.id);
  const rows = ["| 条件 | 結果 | 時間 | 層 | 状態 | 選択肢 | メモリ |", "|---|---|---|---|---|---|---|"];
  const memory = () => process.memoryUsage().heapUsed + process.memoryUsage().arrayBuffers;
  const run = (label, f) => {
    globalThis.gc?.();
    const m0 = memory();
    const t0 = performance.now();
    const { v, stats } = f();
    const ms = performance.now() - t0;
    rows.push(`| ${label} | ${v.toFixed(6)} | ${ms.toFixed(0)} ms | ${stats.layers} | ${stats.states} | ${stats.options} | ${((memory() - m0) / 1e6).toFixed(0)} MB |`);
  };
  const cap = (rules, held, H, targets) => () => {
    const dp = solveCapture(rules, 8, held, H, targets);
    return { v: dp.expected() * 100, stats: dp.stats };
  };
  run("紫 ← リグル・アリス・咲夜・永琳・輝夜（nim）", cap("nim", ["wriggle", "alice", "sakuya", "eirin", "kaguya"], 0, ["yukari"]));
  run("紫 ← リグル・アリス・パチュリー・永琳・輝夜（nim）", cap("nim", ["wriggle", "alice", "patchouli", "eirin", "kaguya"], 0, ["yukari"]));
  run("紫 ← リグル・アリス・パチュリー・永琳・輝夜（card）", cap("card", ["wriggle", "alice", "patchouli", "eirin", "kaguya"], 0, ["yukari"]));
  run("Lv8 いずれか ← パチュリー＋5 人・ヘルプ 3", cap("card", ["patchouli", "alice", "eirin", "kaguya", "remilia", "sakuya"], 3, lv8));
  run("Lv8 いずれか ← 8 人（パチュリー・天子・美鈴・衣玖・小町を含む）・ヘルプ 3", cap("card", ["patchouli", "tenshi", "meiling", "iku", "komachi", "eirin", "yuka", "flandre"], 3, lv8));
  run("Lv8 いずれか ← 10 人（同上＋魔理沙・幽々子）・ヘルプ 2", cap("card", ["patchouli", "tenshi", "meiling", "iku", "komachi", "eirin", "yuka", "flandre", "marisa", "yuyuko"], 2, lv8));
  run("Lv8 いずれか ← 12 人（各レベル 2 人、パチュリー・天子を含む）・ヘルプ 2", cap("card", ["cirno", "keine", "alice", "meiling", "patchouli", "reimu", "eirin", "iku", "tenshi", "komachi", "lunasa", "sakuya"], 2, lv8));
  run("編集 ← 萃香・紫・神奈子・パチュリー・天子・衣玖", () => {
    const e = solveEdit("card", ["suika", "yukari", "kanako", "patchouli", "tenshi", "iku"]);
    const s = { layers: e.front.stats.layers + e.back.stats.layers, states: e.front.stats.states + e.back.stats.states, options: e.front.stats.options + e.back.stats.options };
    return { v: e.front.expected(), stats: s };
  });

  const table = rows.join("\n") + "\n";
  if (process.argv[2]) writeFileSync(process.argv[2], table);
  else process.stdout.write(table);
} finally {
  await vite.close();
}
