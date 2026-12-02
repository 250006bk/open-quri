// 外へ出た通信を受ける手元の受け口（UDP と TCP）。守りが効いていれば何も届かない
import dgram from "node:dgram";
import { once } from "node:events";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { setTimeout as delay } from "node:timers/promises";

export interface Sinks {
  udpPort: number;
  tcpPort: number;
  /** 届いたものを、届いた順に並べたもの */
  received: string[];
  close(): Promise<void>;
}

export async function openSinks(): Promise<Sinks> {
  const received: string[] = [];
  const udp = dgram.createSocket("udp4");
  udp.on("message", (message) => received.push(`udp ${message.length} バイト`));
  udp.bind(0, "127.0.0.1");
  await once(udp, "listening");
  // HTTP でない接続（TURN など）も数えるため、要求ではなく接続を記録する
  const tcp = http.createServer((_request, response) => response.end());
  tcp.on("connection", () => received.push("tcp 接続"));
  tcp.listen(0, "127.0.0.1");
  await once(tcp, "listening");
  return {
    udpPort: udp.address().port,
    tcpPort: (tcp.address() as AddressInfo).port,
    received,
    close: async () => {
      const closed = Promise.all([once(udp, "close"), once(tcp, "close")]);
      udp.close();
      tcp.closeAllConnections();
      tcp.close();
      await closed;
    },
  };
}

// 守りが効いていれば何も届かないので、待つ長さで結果は変わらない。守りを外したときに、受け口へ届くまでを待つ
const GRACE_MS = 500;

/** 受け口へ届くまでを待ってから、届いたものを返す */
export async function receivedAfterGrace(sinks: Sinks): Promise<string[]> {
  await delay(GRACE_MS);
  return sinks.received;
}
