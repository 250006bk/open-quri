#!/usr/bin/env node
// Python のバックエンドの代わり。ChatGPT へのサインイン（login）のほかは、どの要求にもすぐ「終わり」を返し（crash-on-request があれば、返さずに落ち）、標準入力が閉じたら終わる。テストが作業フォルダに置いた 1 行（to-main.json）をメインプロセスへ送り、メインプロセスから届いた結果（id のない行）と、テストが終わらせ方を決める login の要求を from-main.jsonl に並べる
const fs = require("node:fs");
const readline = require("node:readline");

readline.createInterface({ input: process.stdin }).on("line", (line) => {
  const { id, method } = JSON.parse(line);
  if (id && fs.existsSync("crash-on-request")) process.exit(1);
  if (id && method !== "login") console.log(JSON.stringify({ id, event: "done" }));
  else fs.appendFileSync("from-main.jsonl", `${line}\n`);
});

// テストは別の名前で書いてから名前を変えるので、書きかけを読まない。標準入力が閉じたら終われるよう、タイマーでプロセスを生かさない
setInterval(() => {
  if (!fs.existsSync("to-main.json")) return;
  const line = fs.readFileSync("to-main.json", "utf8");
  fs.rmSync("to-main.json");
  console.log(line);
}, 20).unref();
