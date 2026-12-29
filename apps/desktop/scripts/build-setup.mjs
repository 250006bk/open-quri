// 準備画面と設定画面を out/ に作る。スクリプトと CSS は learning-app の共通の部品から作り、HTML はここから写す
import fs from "node:fs";
import { viteBuild } from "./vite-build.mjs";

viteBuild("out/renderer/setup", ["--config", "vite.desktop-setup.config.ts"]);
fs.cpSync("src/renderer/setup/setup.html", "out/renderer/setup/setup.html");
