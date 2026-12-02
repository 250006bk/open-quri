// どの枠でも、ページのスクリプトより先に WebRTC を消す。CSP では止まらず、HTML の教材が STUN / TURN の宛先や名前に入力を載せて外へ送れるため
import { contextBridge } from "electron";

contextBridge.executeInMainWorld({
  func: () => {
    const globals = window as unknown as Record<string, unknown>;
    delete globals.RTCPeerConnection;
    delete globals.webkitRTCPeerConnection;
  },
});
