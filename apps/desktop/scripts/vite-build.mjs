// learning-app にある Vite で、learning-app のコードをビルドする。失敗したら、同じ終了コードで終わる
// 環境変数を `変数=値 コマンド` の形で渡すと Windows のシェル（cmd）で動かないので、Node から渡す
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const learningApp = path.resolve(import.meta.dirname, "../../learning-app");
const vitePackage = createRequire(path.join(learningApp, "package.json")).resolve("vite/package.json");
const viteBin = path.join(path.dirname(vitePackage), JSON.parse(fs.readFileSync(vitePackage, "utf8")).bin.vite);

/** outDir は apps/desktop からのパス */
export function viteBuild(outDir, args, env = {}) {
  const result = spawnSync(
    process.execPath,
    [viteBin, "build", ...args, "--outDir", `../desktop/${outDir}`, "--emptyOutDir"],
    { cwd: learningApp, env: { ...process.env, ...env }, stdio: "inherit" },
  );
  if (result.status !== 0) process.exit(result.status ?? 1);
}
