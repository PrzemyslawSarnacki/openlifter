// vim: set ts=2 sts=2 sw=2 et:
//
// This file is part of OpenLifter, simple Powerlifting meet software.
// Copyright (C) 2019 The OpenPowerlifting Project.
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as
// published by the Free Software Foundation, either version 3 of the
// License, or (at your option) any later version.
//
// This program is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU Affero General Public License for more details.
//
// You should have received a copy of the GNU Affero General Public License
// along with this program.  If not, see <https://www.gnu.org/licenses/>.

// A small MQTT 3.1.1 client over WebSocket, just enough for the public
// relay: publish (also kept by the server for late joiners, "retained"),
// subscribe, and stay connected. Messages use QoS 0: the relay sends the
// whole meet again now and then, so nothing depends on one message.

export const PUBLIC_SERVERS: ReadonlyArray<{ url: string; name: string }> = [
  { url: "wss://broker.hivemq.com:8884/mqtt", name: "HiveMQ" },
  { url: "wss://broker.emqx.io:8084/mqtt", name: "EMQX" },
];

// --- Packets ---------------------------------------------------------------

// Made when first needed, so loading this file needs neither.
const encoder = { encode: (text: string): Uint8Array => new TextEncoder().encode(text) };
const decoder = { decode: (bytes: BufferSource): string => new TextDecoder().decode(bytes) };

const concat = (parts: Array<Uint8Array>): Uint8Array => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
};

const encodeString = (text: string): Uint8Array => {
  const bytes = encoder.encode(text);
  return concat([new Uint8Array([bytes.length >> 8, bytes.length & 255]), bytes]);
};

const encodeLength = (length: number): Uint8Array => {
  const out: Array<number> = [];
  do {
    let digit = length % 128;
    length = Math.floor(length / 128);
    if (length > 0) digit |= 128;
    out.push(digit);
  } while (length > 0);
  return new Uint8Array(out);
};

const packet = (header: number, body: Uint8Array): Uint8Array =>
  concat([new Uint8Array([header]), encodeLength(body.length), body]);

export const connectPacket = (clientId: string, keepAliveSeconds: number): Uint8Array =>
  packet(
    0x10,
    concat([
      encodeString("MQTT"),
      new Uint8Array([4, 0x02, keepAliveSeconds >> 8, keepAliveSeconds & 255]), // Level 4, clean session.
      encodeString(clientId),
    ]),
  );

export const subscribePacket = (packetId: number, filter: string): Uint8Array =>
  packet(0x82, concat([new Uint8Array([packetId >> 8, packetId & 255]), encodeString(filter), new Uint8Array([0])]));

export const publishPacket = (topic: string, payload: string, retain: boolean): Uint8Array =>
  packet(retain ? 0x31 : 0x30, concat([encodeString(topic), encoder.encode(payload)]));

export const PING_PACKET = new Uint8Array([0xc0, 0]);

export type Packet = { type: number; flags: number; body: Uint8Array };

// Splits received bytes into whole packets. Returns them and what is left
// over, the start of a packet still to come.
export const readPackets = (buffer: Uint8Array): { packets: Array<Packet>; rest: Uint8Array } => {
  const packets: Array<Packet> = [];
  let at = 0;
  while (at < buffer.length) {
    let length = 0;
    let multiplier = 1;
    let i = at + 1;
    let complete = false;
    while (i < buffer.length && i < at + 5) {
      const digit = buffer[i++];
      length += (digit & 127) * multiplier;
      multiplier *= 128;
      if ((digit & 128) === 0) {
        complete = true;
        break;
      }
    }
    if (!complete || i + length > buffer.length) break;
    packets.push({ type: buffer[at] >> 4, flags: buffer[at] & 15, body: buffer.slice(i, i + length) });
    at = i + length;
  }
  return { packets, rest: buffer.slice(at) };
};

// The topic and text of a PUBLISH packet.
export const readPublish = (p: Packet): { topic: string; payload: string } => {
  const topicLength = (p.body[0] << 8) | p.body[1];
  const topic = decoder.decode(p.body.slice(2, 2 + topicLength));
  const qos = (p.flags >> 1) & 3;
  const start = 2 + topicLength + (qos > 0 ? 2 : 0);
  return { topic, payload: decoder.decode(p.body.slice(start)) };
};

// --- Client ----------------------------------------------------------------

export type MqttStatus = "connecting" | "connected" | "offline";

const KEEP_ALIVE_SECONDS = 30;

// Stays connected until closed: it reconnects after a drop, and subscribes
// again, so callers don't have to care.
export class MqttClient {
  url: string;
  socket: WebSocket | null = null;
  filters: Array<string> = [];
  onMessage: (topic: string, payload: string) => void;
  onStatus: (status: MqttStatus) => void;
  status: MqttStatus = "connecting";
  buffer = new Uint8Array(0);
  pinger: number | undefined;
  retryMs = 1000;
  closed = false;
  nextPacketId = 1;

  constructor(
    url: string,
    onMessage: (topic: string, payload: string) => void,
    onStatus: (status: MqttStatus) => void = () => undefined,
  ) {
    this.url = url;
    this.onMessage = onMessage;
    this.onStatus = onStatus;
    this.open();
  }

  setStatus(status: MqttStatus) {
    if (this.status === status) return;
    this.status = status;
    this.onStatus(status);
  }

  open = () => {
    if (this.closed) return;
    let socket: WebSocket;
    try {
      socket = new WebSocket(this.url, ["mqtt"]);
    } catch (e) {
      this.setStatus("offline");
      return;
    }
    this.socket = socket;
    this.buffer = new Uint8Array(0);
    socket.binaryType = "arraybuffer";
    socket.onopen = () => {
      const id = "openlifter-" + Math.random().toString(36).slice(2, 12);
      socket.send(connectPacket(id, KEEP_ALIVE_SECONDS));
    };
    socket.onmessage = (event: MessageEvent) => {
      const { packets, rest } = readPackets(concat([this.buffer, new Uint8Array(event.data as ArrayBuffer)]));
      this.buffer = rest;
      packets.forEach(this.handle);
    };
    socket.onclose = () => {
      window.clearInterval(this.pinger);
      if (this.socket !== socket) return;
      this.socket = null;
      if (this.closed) return;
      this.setStatus("offline");
      window.setTimeout(this.open, this.retryMs);
      this.retryMs = Math.min(this.retryMs * 2, 15000);
    };
  };

  handle = (p: Packet) => {
    if (p.type === 2) {
      // CONNACK
      if (p.body[1] !== 0) {
        this.socket?.close();
        return;
      }
      this.retryMs = 1000;
      this.filters.forEach((f) => this.socket?.send(subscribePacket(this.packetId(), f)));
      window.clearInterval(this.pinger);
      this.pinger = window.setInterval(() => this.socket?.send(PING_PACKET), (KEEP_ALIVE_SECONDS * 1000) / 2);
      this.setStatus("connected");
    } else if (p.type === 3) {
      const { topic, payload } = readPublish(p);
      this.onMessage(topic, payload);
    }
  };

  packetId(): number {
    this.nextPacketId = (this.nextPacketId % 65535) + 1;
    return this.nextPacketId;
  }

  subscribe(filter: string) {
    this.filters.push(filter);
    if (this.status === "connected") this.socket?.send(subscribePacket(this.packetId(), filter));
  }

  // Sends now if connected. Returns whether it was sent.
  publish(topic: string, payload: string, retain: boolean): boolean {
    if (this.status !== "connected" || this.socket === null || this.socket.readyState !== WebSocket.OPEN) return false;
    this.socket.send(publishPacket(topic, payload, retain));
    return true;
  }

  close() {
    this.closed = true;
    window.clearInterval(this.pinger);
    if (this.socket !== null) {
      if (this.socket.readyState === WebSocket.OPEN) this.socket.send(new Uint8Array([0xe0, 0])); // DISCONNECT
      this.socket.close();
    }
    this.socket = null;
  }
}
