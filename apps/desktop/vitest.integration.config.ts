import { defineConfig } from "vitest/config";

// 実物の Electron でビルドした本体（out/）を動かすテスト。Electron を偽物に置き換える単体のテストとは分けて流す
export default defineConfig({
  test: {
    environment: "node",
    include: ["integration/**/*.test.ts"],
    // ウィンドウを 1 つずつ開く（画面のないサーバーを分け合うので、並べて動かさない）
    fileParallelism: false,
    testTimeout: 30_000,
    // 初回は Electron 本体の取得を待つ
    hookTimeout: 180_000,
  },
});
