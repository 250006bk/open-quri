import dgram from "node:dgram";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openSinks, receivedAfterGrace, type Sinks } from "./sinks";

// 守りのテストは「受け口に何も届かない」ことを確かめるので、届いたものを受け口が取りこぼさないことを先に確かめる
describe("手元の受け口", () => {
  let sinks: Sinks;

  beforeEach(async () => {
    sinks = await openSinks();
  });

  afterEach(async () => {
    await sinks.close();
  });

  it("届いた UDP を記録する", async () => {
    const socket = dgram.createSocket("udp4");
    socket.send("leak", sinks.udpPort, "127.0.0.1", () => socket.close());

    await expect.poll(() => sinks.received).toEqual(["udp 4 バイト"]);
  });

  it("届いた TCP の接続を記録する", async () => {
    await fetch(`http://127.0.0.1:${sinks.tcpPort}/leak`);

    expect(sinks.received).toEqual(["tcp 接続"]);
  });

  it("受け口へ届くまでを待ってから、届いたものを返す", async () => {
    const socket = dgram.createSocket("udp4");
    socket.send("leak", sinks.udpPort, "127.0.0.1", () => socket.close());

    expect(await receivedAfterGrace(sinks)).toEqual(["udp 4 バイト"]);
  });
});
