// メインプロセスに先に読み込ませる。本体が捕まえなかった例外は Electron がダイアログを出し、受け手のない reject（whenReady の中の例外など）は警告だけで、どちらもウィンドウが開かないまま起動が止まる。標準エラーに出してすぐ終わらせる（Playwright が起動の失敗として、出たものと一緒に知らせる）
function exit(error) {
  console.error(error);
  process.exit(1);
}

process.on("uncaughtException", exit);
process.on("unhandledRejection", exit);
