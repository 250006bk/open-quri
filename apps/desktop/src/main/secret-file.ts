// 秘密の文字列（ChatGPT の資格情報など）を 1 つ、中身を見ずに OS の鍵で暗号化してファイルに保存する。クラウドのトークン（cloud-auth.ts）と同じ safeStorage を使い、キーチェーンの確認を 1 つにまとめる
import type { SafeStorage } from "electron";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const digest = (value: string) => createHash("sha256").update(value).digest("hex");

// 鍵が変わったりファイルの一部が壊れたりすると、復号はまれに失敗せず、変わった中身を返す。見分けられるよう、ハッシュを添えて暗号化する
function wrap(value: string): string {
  return JSON.stringify({ value, sha256: digest(value) });
}

function unwrap(text: string): string {
  let value: unknown;
  let sha256: unknown;
  try {
    ({ value, sha256 } = JSON.parse(text) as { value?: unknown; sha256?: unknown });
  } catch {
    // JSON.parse のエラーは中身の一部を含み、ログに秘密が出かねないので、そのまま投げない
  }
  if (typeof value !== "string" || sha256 !== digest(value)) {
    throw new Error("復号した中身が、保存したものと違います");
  }
  return value;
}

export class SecretFile {
  private current: string | null = null;
  // 読めなかったときに要求のたびにキーチェーンの確認を出し続けないよう、保存したものは起動後に一度だけ読む
  private loaded = false;
  private state: SecretStorage = "ok";
  // 使わなくなったファイルを消せずに残した。次に起動すると読んでしまう
  private leftover = false;

  constructor(
    private readonly file: string,
    private readonly encryption: Pick<SafeStorage, "encryptString" | "decryptString">,
  ) {}

  load(): string | null {
    if (this.loaded) return this.current;
    this.loaded = true;
    if (!fs.existsSync(this.file)) return null;
    try {
      this.current = unwrap(this.encryption.decryptString(fs.readFileSync(this.file)));
    } catch (error) {
      console.error(`[secret-file] ${path.basename(this.file)} を読めませんでした`, error);
      this.state = "unreadable";
    }
    return this.current;
  }

  // 暗号化できないときは平文で残さず、アプリを閉じるまでメモリにだけ持つ
  save(value: string): void {
    this.loaded = true;
    this.current = value;
    const temporary = `${this.file}.tmp`;
    try {
      // 途中で落ちても前のものが壊れないよう、別の名前で書いてから置き換える
      fs.writeFileSync(temporary, this.encryption.encryptString(wrap(value)), { mode: 0o600 });
      fs.renameSync(temporary, this.file);
      this.state = "ok";
      this.leftover = false;
    } catch (error) {
      console.error(`[secret-file] ${path.basename(this.file)} を保存できませんでした`, error);
      this.state = "unsaved";
      // 前のものを残すと、次に起動したときに古い値（使い捨ての更新用トークンなど）を読んでしまう
      this.discard(temporary);
      this.leftover = !this.discard(this.file);
    }
  }

  // 消せなくても、メモリに持ったもので使い続けられるようにする
  private discard(file: string): boolean {
    try {
      fs.rmSync(file, { force: true });
      return true;
    } catch (error) {
      console.error(`[secret-file] ${path.basename(file)} を消せませんでした`, error);
      return false;
    }
  }

  delete(): void {
    this.loaded = true;
    this.current = null;
    this.state = "ok";
    this.leftover = !this.discard(this.file);
  }

  /** 残ったファイルだけを消し直し、残っていなければ true を返す。いま持っているものは変えない */
  deleteLeftover(): boolean {
    if (this.leftover) this.leftover = !this.discard(this.file);
    return !this.leftover;
  }

  hasLeftover(): boolean {
    return this.leftover;
  }

  storage(): SecretStorage {
    return this.state;
  }
}
