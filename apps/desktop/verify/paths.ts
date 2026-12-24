// 動作確認で使うファイルの場所
import path from "node:path";

export const desktopDir = path.resolve(import.meta.dirname, "..");
export const hooksDir = path.join(import.meta.dirname, "hooks");
/** 確認のたびに書くもの（アプリのデータ・ログ・スクリーンショット）。リポジトリには入れない */
export const stateDir = path.join(desktopDir, ".verify");
export const dataDir = path.join(stateDir, "data");
export const screenshotsDir = path.join(stateDir, "screenshots");
export const appLog = path.join(stateDir, "app.log");
export const daemonLog = path.join(stateDir, "daemon.log");
export const modelRequestsLog = path.join(stateDir, "model-requests.jsonl");
/** 動いているデーモンの受け口（UNIX ソケット）のパスを書いておくファイル */
export const sessionFile = path.join(stateDir, "session.json");
