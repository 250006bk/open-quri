#!/usr/bin/env node
// Python のバックエンドの代わり。どの要求にもすぐ「終わり」を返し、標準入力が閉じたら終わる
const readline = require("node:readline");

readline.createInterface({ input: process.stdin }).on("line", (line) => {
  const { id } = JSON.parse(line);
  if (id) console.log(JSON.stringify({ id, event: "done" }));
});
