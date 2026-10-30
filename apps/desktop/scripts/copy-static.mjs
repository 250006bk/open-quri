// 準備画面の HTML と CSS を out/ に写す（tsc は .ts しか出力しない）
import fs from "node:fs";

for (const file of ["setup.html", "style.css"]) {
  fs.cpSync(`src/renderer/setup/${file}`, `out/renderer/setup/${file}`);
}
