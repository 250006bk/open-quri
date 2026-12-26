// 秘密の文字列の保管のテスト（OS の鍵での暗号化は、base64 にするだけの偽物に置き換える）
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SecretFile } from "./secret-file";

const FIRST = JSON.stringify({ refresh_token: "refresh-1" });
const SECOND = JSON.stringify({ refresh_token: "refresh-2" });

const working = {
  encryptString: (text: string) => Buffer.from(Buffer.from(text).toString("base64")),
  decryptString: (encrypted: Buffer) => Buffer.from(encrypted.toString(), "base64").toString(),
};
const refuse = () => {
  throw new Error("Encryption is not available.");
};
const unavailable = { encryptString: refuse, decryptString: refuse };

let dir: string;
let file: string;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "secret-file-"));
  file = path.join(dir, "secret.bin");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
  fs.rmSync(dir, { recursive: true, force: true });
});

describe("SecretFile", () => {
  it("暗号化して保存し、次に起動したときに読み戻す", () => {
    new SecretFile(file, working).save(FIRST);

    expect(fs.readdirSync(dir)).toEqual(["secret.bin"]);
    expect(fs.readFileSync(file, "utf8")).not.toContain("refresh-1");
    const restarted = new SecretFile(file, working);
    expect(restarted.load()).toBe(FIRST);
    expect(restarted.storage()).toBe("ok");
  });

  it("保存したことがなければ null を返す", () => {
    const secret = new SecretFile(file, working);

    expect(secret.load()).toBeNull();
    expect(secret.storage()).toBe("ok");
  });

  it("暗号化できなければ、使えなくなった前のものも含めてファイルに残さず、閉じるまでメモリに持つ", () => {
    new SecretFile(file, working).save(FIRST);
    const secret = new SecretFile(file, unavailable);

    secret.save(SECOND);

    expect(fs.readdirSync(dir)).toEqual([]);
    expect(secret.load()).toBe(SECOND);
    expect(secret.storage()).toBe("unsaved");
  });

  it.each(["secret.bin.tmp", "secret.bin"])(
    "保存に失敗し、%s も消せなくても、もう一方を消し、閉じるまでメモリに持つ",
    (undeletable) => {
      fs.writeFileSync(file, "前のもの");
      fs.rmSync(path.join(dir, undeletable), { force: true });
      // 同じ名前のフォルダは、書き込みも rmSync での削除もできない
      fs.mkdirSync(path.join(dir, undeletable));
      const secret = new SecretFile(file, working);

      secret.save(SECOND);

      expect(fs.readdirSync(dir)).toEqual([undeletable]);
      expect(secret.load()).toBe(SECOND);
      expect(secret.storage()).toBe("unsaved");
      // 一時ファイルは起動しても読まないので、残っても前のものには戻らない
      expect(secret.hasLeftover()).toBe(undeletable === "secret.bin");
    },
  );

  it("保存したものを復号できなければ、一度だけ試し、次の起動で読めるようファイルは残す", () => {
    new SecretFile(file, working).save(FIRST);
    const decryptString = vi.fn(refuse);
    const secret = new SecretFile(file, { ...working, decryptString });

    expect(secret.load()).toBeNull();
    expect(secret.load()).toBeNull();

    expect(secret.storage()).toBe("unreadable");
    expect(decryptString).toHaveBeenCalledTimes(1);
    expect(new SecretFile(file, working).load()).toBe(FIRST);
  });

  // 鍵が変わると、復号はふつう失敗するが、まれに失敗せずでたらめな文字を返す
  it.each([
    ["でたらめな文字", "\u0003\ufffd~x"],
    ["空の文字", ""],
    ["ほかの形の JSON", "1"],
    ["一部が壊れ、形だけは合っている JSON", JSON.stringify({ value: "{" })],
  ])("復号が失敗せずに%sを返しても、読めなかったものとして扱う", (_name, decrypted) => {
    new SecretFile(file, working).save(FIRST);
    const secret = new SecretFile(file, { ...working, decryptString: () => decrypted });

    expect(secret.load()).toBeNull();
    expect(secret.storage()).toBe("unreadable");
  });

  it("復号した中身が 1 文字でも変わっていれば、読めなかったものとして扱う", () => {
    new SecretFile(file, working).save(FIRST);
    const secret = new SecretFile(file, {
      ...working,
      decryptString: (encrypted) => working.decryptString(encrypted).replace("refresh-1", "refresh-7"),
    });

    expect(secret.load()).toBeNull();
    expect(secret.storage()).toBe("unreadable");
  });

  it("消すと、手元にもファイルにも残らない", () => {
    const secret = new SecretFile(file, working);
    secret.save(FIRST);

    secret.delete();

    expect(secret.load()).toBeNull();
    expect(fs.readdirSync(dir)).toEqual([]);
  });

  it("ファイルを消せなくても例外を投げず、残っていることを知らせ、次に消せたら知らせをやめる", () => {
    const secret = new SecretFile(file, working);
    // 同じ名前のフォルダは、rmSync で消せない
    fs.mkdirSync(file);

    secret.delete();

    expect(secret.load()).toBeNull();
    expect(secret.hasLeftover()).toBe(true);

    fs.rmdirSync(file);
    secret.delete();
    expect(secret.hasLeftover()).toBe(false);
  });

  it("残ったものだけを消し直し、そのあとに預かったものは持ち続ける", () => {
    const secret = new SecretFile(file, working);
    fs.mkdirSync(file);
    secret.delete();
    secret.save(SECOND);

    expect(secret.deleteLeftover()).toBe(false);
    expect(secret.hasLeftover()).toBe(true);

    fs.rmdirSync(file);
    expect(secret.deleteLeftover()).toBe(true);
    expect(secret.hasLeftover()).toBe(false);
    expect(secret.load()).toBe(SECOND);
    expect(secret.storage()).toBe("unsaved");
  });

  it("残っていなければ、消し直しても保存したものを消さない", () => {
    const secret = new SecretFile(file, working);
    secret.save(FIRST);

    expect(secret.deleteLeftover()).toBe(true);

    expect(new SecretFile(file, working).load()).toBe(FIRST);
  });

  it("残っていても、次に保存できれば置き換わる", () => {
    const secret = new SecretFile(file, working);
    fs.mkdirSync(file);
    secret.delete();
    fs.rmdirSync(file);

    secret.save(SECOND);

    expect(secret.hasLeftover()).toBe(false);
    expect(new SecretFile(file, working).load()).toBe(SECOND);
  });
});
