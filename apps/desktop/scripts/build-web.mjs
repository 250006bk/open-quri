// learning-app のデスクトップ版（--mode desktop）を web-dist/ にビルドする
import { viteBuild } from "./vite-build.mjs";

viteBuild("web-dist", ["--mode", "desktop"], {
  VITE_API_BASE_URL: "/",
  VITE_MATERIAL_CARD_LAYOUT_ENABLED: "true",
});
