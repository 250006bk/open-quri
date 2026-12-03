import { defineConfig } from "vitest/config";

// メインプロセスの部品のテスト（Electron は各テストで偽物に置き換える）
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
