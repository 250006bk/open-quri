// アプリと外のサービスの代わりを動かし続け、cli.ts から届く操作を 1 つずつ行う。cli.ts が裏で起動する
import fs from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { text } from "node:stream/consumers";
import { type ElectronApplication, type Locator, type Page, _electron as electron } from "playwright-core";
import { AUTHKIT_DOMAIN } from "./fakes/authkit.ts";
import { parseModelReply } from "./fakes/openai.ts";
import { type Fakes, startFakes } from "./fakes/server.ts";
import {
  appLog,
  dataDir,
  desktopDir,
  hooksDir,
  modelRequestsLog,
  screenshotsDir,
  sessionFile,
} from "./paths.ts";

const ACTION_TIMEOUT_MS = 10_000;
const SIGN_IN_HOST = "auth.openai.com";

interface Running {
  app: ElectronApplication;
  page: Page;
  fakes: Fakes;
}

function log(line: string): void {
  fs.appendFileSync(appLog, line.endsWith("\n") ? line : `${line}\n`);
}

async function launch(): Promise<Running> {
  const fakes = await startFakes((body) => fs.appendFileSync(modelRequestsLog, `${JSON.stringify(body)}\n`));
  const inherited = Object.entries(process.env).filter((entry): entry is [string, string] => entry[1] !== undefined);
  const app = await electron.launch({
    executablePath: createRequire(import.meta.url)("electron") as string,
    args: [
      "-r",
      path.join(desktopDir, "integration/pages/exit-on-uncaught.cjs"),
      "-r",
      path.join(hooksDir, "main.cjs"),
      desktopDir,
      `--user-data-dir=${path.join(dataDir, "electron")}`,
    ],
    env: {
      ...Object.fromEntries(inherited),
      QURI_CLOUD_API_URL: fakes.url,
      QURI_CLOUD_MATERIALS_ORIGIN: fakes.url,
      QURI_CLOUD_AUTHKIT_DOMAIN: AUTHKIT_DOMAIN,
      QURI_CLOUD_AUTHKIT_CLIENT_ID: "client_verify",
      QURI_DESKTOP_DATA_DIR: path.join(dataDir, "backend"),
      QURI_VERIFY_FAKES_URL: fakes.url,
      PYTHONPATH: path.join(hooksDir, "python"),
    },
  });
  const child = app.process();
  child.stdout?.on("data", (chunk: Buffer) => log(chunk.toString()));
  child.stderr?.on("data", (chunk: Buffer) => log(chunk.toString()));
  const page = await app.firstWindow();
  page.setDefaultTimeout(ACTION_TIMEOUT_MS);
  page.on("console", (message) => log(`[console:${message.type()}] ${message.text()}`));
  page.on("pageerror", (error) => log(`[pageerror] ${error.stack ?? error.message}`));
  await page.waitForLoadState();
  return { app, page, fakes };
}

const openedUrls = (app: ElectronApplication) =>
  app.evaluate(() => (globalThis as unknown as { quriVerifyOpenedUrls: string[] }).quriVerifyOpenedUrls);

async function finishChatGptSignIn({ app, fakes }: Running, decision: "approve" | "deny"): Promise<void> {
  const signIn = (await openedUrls(app)).map((url) => new URL(url)).findLast((url) => url.host === SIGN_IN_HOST);
  if (!signIn) throw new Error("ChatGPT のサインイン画面がまだ開かれていません");
  await fakes.openai.finishSignIn(signIn, decision);
}

async function signIn(running: Running): Promise<void> {
  const { app, page, fakes } = running;
  const quri = page.locator("#quri-status");
  const chatgpt = page.locator("#chatgpt-status");
  await page.waitForFunction(() => !document.querySelector("#chatgpt-status")?.textContent?.startsWith("確認"));
  if (!(await quri.textContent())?.startsWith("ログイン済み")) {
    await page.locator("#quri-login").click();
    await page.locator("#quri-code").waitFor();
    fakes.authkit.approve();
    await quri.getByText("ログイン済み").waitFor();
  }
  if (!(await chatgpt.textContent())?.startsWith("接続済み")) {
    const before = (await openedUrls(app)).length;
    await page.locator("#chatgpt-login").click();
    while ((await openedUrls(app)).length === before) await page.waitForTimeout(50);
    await finishChatGptSignIn(running, "approve");
    await chatgpt.getByText("接続済み").waitFor();
  }
  await page.locator("#open-app").click();
  await page.waitForURL("app://quri/**");
}

// 教材の枠の中は、親のページの要素としては出ないので、枠ごとに番号を付けて並べる
async function describe(page: Page): Promise<string> {
  const parts = await Promise.all(
    page.frames().map(async (frame, index) => {
      const heading = index === 0 ? frame.url() : `[frame=${index}] ${frame.url()}`;
      return `${heading}\n${await frame.locator("body").ariaSnapshot()}`;
    }),
  );
  return parts.join("\n");
}

// 「frame=1 button」のように、snapshot が出した枠の番号を頭に付けると、その枠の中を指す
function locate(page: Page, selector: string): Locator {
  const inFrame = /^frame=(\d+) (.+)$/s.exec(selector);
  if (!inFrame) return page.locator(selector);
  const frame = page.frames()[Number(inFrame[1])];
  if (!frame) throw new Error(`枠 ${inFrame[1]} がありません。snapshot で番号を確かめてください`);
  return frame.locator(inFrame[2]);
}

type Command = (running: Running, args: string[]) => Promise<string>;

const commands: Record<string, Command> = {
  "sign-in": async (running) => {
    await signIn(running);
    return running.page.url();
  },
  snapshot: ({ page }) => describe(page),
  screenshot: async ({ page }, [name = "screen"]) => {
    const file = path.join(screenshotsDir, `${path.basename(name, ".png")}.png`);
    await page.screenshot({ path: file });
    return file;
  },
  click: async ({ page }, [selector]) => {
    await locate(page, selector).click();
    return "";
  },
  fill: async ({ page }, [selector, value]) => {
    await locate(page, selector).fill(value);
    return "";
  },
  press: async ({ page }, [key]) => {
    await page.keyboard.press(key);
    return "";
  },
  wait: async ({ page }, [selector]) => {
    await locate(page, selector).first().waitFor();
    return "";
  },
  eval: async ({ page }, [expression]) => JSON.stringify(await page.evaluate(expression), null, 2) ?? "",
  "eval-main": async ({ app }, [expression]) => JSON.stringify(await app.evaluate(expression), null, 2) ?? "",
  approve: async (running, [service]) => {
    if (service === "quri") running.fakes.authkit.approve();
    else await finishChatGptSignIn(running, "approve");
    return "";
  },
  deny: async (running) => {
    await finishChatGptSignIn(running, "deny");
    return "";
  },
  reply: async ({ fakes }, [reply]) => {
    fakes.openai.enqueue(parseModelReply(reply));
    return "";
  },
};

async function main(): Promise<void> {
  const running = await launch();
  const socketDir = fs.mkdtempSync(path.join(os.tmpdir(), "quri-verify-"));
  const socket = path.join(socketDir, "daemon.sock");

  let stopping = false;
  const stop = async () => {
    if (stopping) return;
    stopping = true;
    fs.rmSync(sessionFile, { force: true });
    await running.app.close();
    await running.fakes.close();
    fs.rmSync(socketDir, { recursive: true, force: true });
    process.exit(0);
  };
  running.app.on("close", () => void stop());
  process.on("SIGTERM", () => void stop());

  // 操作を同時に受けても、1 つずつ順に行う
  let queue: Promise<unknown> = Promise.resolve();
  const server = http.createServer((request, response) => {
    queue = queue.then(async () => {
      const { command, args } = JSON.parse(await text(request)) as { command: string; args: string[] };
      if (command === "stop") {
        response.end("");
        void stop();
        return;
      }
      try {
        response.end(await commands[command](running, args));
      } catch (error) {
        response.writeHead(500).end((error as Error).message);
      }
    });
  });
  // TCP のポートは開かない（ほかのプロセスやブラウザのページから操作させない）
  server.listen(socket, () => fs.writeFileSync(sessionFile, JSON.stringify({ socket })));
}

await main();
