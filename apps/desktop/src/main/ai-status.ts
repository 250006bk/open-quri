// 準備画面に見せる、AI への接続の状態。接続の種類はバックエンド、保管の状態はメインプロセスが知っている
import type { BackendEvent } from "./backend";

function connectionOf(status: BackendEvent | null): AiConnectionKind | null {
  const connection = status?.connection;
  return connection === "chatgpt" || connection === "api_key" ? connection : null;
}

function noticeOf(
  connection: AiConnectionKind | null,
  storage: Record<AiConnectionKind, SecretStorage>,
): SecretStorage {
  if (connection) return storage[connection];
  // 接続していれば、使っていないほうを読めなかったことは知らせなくてよい
  return Object.values(storage).includes("unreadable") ? "unreadable" : "ok";
}

export function aiStatus(
  status: BackendEvent | null,
  storage: Record<AiConnectionKind, SecretStorage>,
  leftover: boolean,
): SetupStatus["ai"] {
  const connection = connectionOf(status);
  return {
    connection,
    model: typeof status?.model === "string" ? status.model : "",
    storage: noticeOf(connection, storage),
    leftover,
  };
}
