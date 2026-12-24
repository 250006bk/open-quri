// デスクトップアプリを、画面のない環境でも起動して操作するためのコマンド。使い方は .claude/skills/desktop-app-verification にある
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { text } from "node:stream/consumers";
import { setTimeout as sleep } from "node:timers/promises";
import {
  appLog,
  daemonLog,
  dataDir,
  desktopDir,
  modelRequestsLog,
  screenshotsDir,
  sessionFile,
  stateDir,
} from "./paths.ts";

const START_TIMEOUT_MS = 120_000;

// 操作の名前と、要る引数の数の範囲
const ACTIONS: Record<string, [min: number, max: number]> = {
  "sign-in": [0, 0],
  snapshot: [0, 0],
  screenshot: [0, 1],
  click: [1, 1],
  fill: [2, 2],
  press: [1, 1],
  wait: [1, 1],
  eval: [1, 1],
  "eval-main": [1, 1],
  approve: [1, 1],
  deny: [1, 1],
  reply: [1, 1],
};

const USAGE = `使い方: pnpm verify <コマンド>
  start [--fresh] [--no-build]   ビルドして起動する（--fresh: 前のデータを消す）
  sign-in                        準備画面の 2 つのログインを済ませ、Quri を開く
  snapshot                       画面の要素を文字で出す
  screenshot [名前]              画面を画像に保存し、パスを出す
  click <selector> / fill <selector> <文字> / press <キー> / wait <selector>
  eval <式> / eval-main <式>     画面 / メインプロセス（electron を使える）で式を動かす
  approve quri|chatgpt           開いたログインの画面で許可する
  deny chatgpt                   開いたサインインの画面で拒む
  reply <JSON> | reply @<ファイル>  AI の次の回答を決める
  stop                           終了する（データは残る）`;

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

function socketPath(): string | null {
  if (!fs.existsSync(sessionFile)) return null;
  return (JSON.parse(fs.readFileSync(sessionFile, "utf8")) as { socket: string }).socket;
}

function send(socketPath: string, command: string, args: string[]): Promise<{ ok: boolean; body: string }> {
  return new Promise((resolve, reject) => {
    const request = http.request({ socketPath, method: "POST" }, (response) => {
      text(response).then((body) => resolve({ ok: response.statusCode === 200, body }), reject);
    });
    request.on("error", reject);
    request.end(JSON.stringify({ command, args }));
  });
}

async function run(script: string): Promise<void> {
  // package.json のスクリプトを、PATH の pnpm を探さずに、いま動いている Node.js で実行する
  const child = spawn(process.execPath, ["--run", script], { cwd: desktopDir, stdio: ["ignore", "pipe", "pipe"] });
  const output = Promise.all([text(child.stdout), text(child.stderr)]);
  const status = await new Promise<number | null>((resolve, reject) => {
    child.on("error", reject);
    child.on("close", resolve);
  });
  if (status !== 0) fail(`${script} に失敗しました\n${(await output).join("\n")}`);
}

async function start(flags: string[]): Promise<void> {
  const unknown = flags.filter((flag) => !["--fresh", "--no-build"].includes(flag));
  if (unknown.length > 0) fail(USAGE);
  const running = socketPath();
  if (running) {
    const alive = await send(running, "snapshot", []).then(() => true, () => false);
    if (alive) fail("すでに起動しています。先に pnpm verify stop を実行してください");
    fs.rmSync(sessionFile);
  }
  if (!flags.includes("--no-build")) await Promise.all([run("build"), run("build:web")]);
  if (flags.includes("--fresh")) fs.rmSync(dataDir, { recursive: true, force: true });
  fs.mkdirSync(screenshotsDir, { recursive: true });
  fs.mkdirSync(dataDir, { recursive: true });
  for (const file of [appLog, modelRequestsLog]) fs.writeFileSync(file, "");

  const daemon = [process.execPath, path.join(import.meta.dirname, "daemon.ts")];
  // 画面のない Linux では、仮の画面の中で動かす
  const headless = process.platform === "linux" && !process.env.DISPLAY && !process.env.WAYLAND_DISPLAY;
  const [command, ...args] = headless
    ? ["xvfb-run", "--auto-servernum", "--server-args=-screen 0 1600x1000x24", ...daemon]
    : daemon;
  const out = fs.openSync(daemonLog, "w");
  const child = spawn(command, args, { cwd: desktopDir, detached: true, stdio: ["ignore", out, out] });
  let ended = false;
  child.on("error", (error) => {
    fs.appendFileSync(daemonLog, String(error));
    ended = true;
  });
  child.on("exit", () => (ended = true));
  const deadline = Date.now() + START_TIMEOUT_MS;
  while (!socketPath()) {
    if (ended || Date.now() > deadline) {
      if (!ended) child.kill();
      fail(`起動できませんでした\n${fs.readFileSync(daemonLog, "utf8")}\n${fs.readFileSync(appLog, "utf8")}`);
    }
    await sleep(100);
  }
  child.unref();
  console.log(`起動しました。ログとスクリーンショットは ${path.relative(process.cwd(), stateDir) || "."} にあります`);
}

async function stop(socket: string): Promise<void> {
  await send(socket, "stop", []);
  while (fs.existsSync(path.dirname(socket))) await sleep(50);
}

async function main(): Promise<void> {
  const [command, ...args] = process.argv.slice(2);
  if (command === "start") return start(args);
  const range = command === "stop" ? [0, 0] : ACTIONS[command];
  if (!range || args.length < range[0] || args.length > range[1]) fail(USAGE);
  if (command === "approve" && !["quri", "chatgpt"].includes(args[0])) fail(USAGE);
  if (command === "deny" && args[0] !== "chatgpt") fail(USAGE);
  const socket = socketPath();
  if (!socket) fail("起動していません。先に pnpm verify start を実行してください");
  if (command === "stop") return stop(socket);
  if (command === "reply" && args[0].startsWith("@")) args[0] = fs.readFileSync(args[0].slice(1), "utf8");
  const { ok, body } = await send(socket, command, args);
  if (!ok) fail(body);
  if (body) console.log(body);
}

await main();
