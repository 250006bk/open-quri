// テストごとに受け口とアプリを開き、終わったら閉じる
import { afterEach, beforeEach } from "vitest";
import { openSinks, type Sinks } from "./sinks";
import { launchApp, type RunningApp } from "./staged-app";

export type Opened = RunningApp & { sinks: Sinks };

/** describe の中で呼ぶ。返した関数で、そのテストのために開いた受け口とアプリを受け取る */
export function openForEachTest(): () => Opened {
  let openedSinks: Sinks | undefined;
  let launched: RunningApp | undefined;

  beforeEach(async () => {
    openedSinks = await openSinks();
    launched = await launchApp();
  });

  // 開けなかったものや前のテストで閉じたものを閉じ直さないよう、閉じたら忘れる。アプリを閉じるのに失敗しても、受け口は閉じる
  afterEach(async ({ task }) => {
    // 実物の Electron は環境で振る舞いが変わりうるので、落ちたときはウィンドウのコンソールも見せる
    if (launched && task.result?.state === "fail") {
      console.error(launched.consoleMessages.join("\n"));
    }
    try {
      await launched?.close();
    } finally {
      launched = undefined;
      await openedSinks?.close();
      openedSinks = undefined;
    }
  });

  return () => {
    if (!openedSinks || !launched) throw new Error("受け口とアプリを開けていません");
    return { ...launched, sinks: openedSinks };
  };
}
