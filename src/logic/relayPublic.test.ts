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

import { TextDecoder, TextEncoder } from "util";

import { connectPacket, publishPacket, readPackets, readPublish, subscribePacket } from "./mqtt";
import { makeQrCode } from "./qr";
import { DEFAULT_RELAY_CONFIG, makeLifterLink, makeRefereeLink, makeViewerLink, readLinkParams } from "./relay";
import { deriveLifterSecret, makeSecret, makeSigningKeys, seal, sign, unseal, verify } from "./relayCrypto";

// jsdom lacks these; the browser has them.
beforeAll(() => {
  Object.assign(global, { TextEncoder, TextDecoder });
  Object.defineProperty(window, "crypto", { value: require("crypto").webcrypto, configurable: true });
});

describe("MQTT packets", () => {
  it("encodes packets with their lengths", () => {
    const connect = connectPacket("abc", 30);
    expect(Array.from(connect.slice(0, 2))).toEqual([0x10, connect.length - 2]);
    expect(Array.from(subscribePacket(1, "t/#"))).toEqual([0x82, 8, 0, 1, 0, 3, 116, 47, 35, 0]);
  });

  it("reads packets split across or joined in WebSocket messages", () => {
    const long = "x".repeat(300); // Needs two length bytes.
    const both = new Uint8Array([...publishPacket("a/b", long, true), ...publishPacket("c", "hi", false)]);
    const first = readPackets(both.slice(0, 100));
    expect(first.packets).toEqual([]);
    const all = readPackets(both);
    expect(all.rest.length).toBe(0);
    expect(all.packets.map((p) => [p.flags, readPublish(p)])).toEqual([
      [1, { topic: "a/b", payload: long }],
      [0, { topic: "c", payload: "hi" }],
    ]);
  });
});

describe("relay encryption", () => {
  it("seals so only the same secret opens", async () => {
    const secret = makeSecret();
    const sealed = await seal(secret, { kg: 120 });
    expect(await unseal(secret, sealed)).toEqual({ kg: 120 });
    expect(await unseal(makeSecret(), sealed)).toBeNull();
    // A changed message doesn't open either.
    const tampered = sealed.slice(0, -2) + (sealed.endsWith("A") ? "BB" : "AA");
    expect(await unseal(secret, tampered)).toBeNull();
  });

  it("gives each lifter their own secret, the same every time", async () => {
    const meet = makeSecret();
    const first = await deriveLifterSecret(meet, 1);
    expect(first).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(await deriveLifterSecret(meet, 1)).toEqual(first);
    expect(await deriveLifterSecret(meet, 2)).not.toEqual(first);
  });

  it("signs so viewers can tell the scoring computer's messages from fakes", async () => {
    const keys = await makeSigningKeys();
    const signature = await sign(keys.privateKey, "meet");
    expect(await verify(keys.publicKey, "meet", signature)).toBe(true);
    expect(await verify(keys.publicKey, "fake", signature)).toBe(false);
    const other = await makeSigningKeys();
    expect(await verify(other.publicKey, "meet", signature)).toBe(false);
  });
});

describe("public relay links", () => {
  it("round-trips viewer, referee and lifter links, with keys after #", async () => {
    const config = {
      ...DEFAULT_RELAY_CONFIG,
      live: true,
      room: "abcdefgh12345678",
      viewKey: makeSecret(),
      refereeKey: makeSecret(),
      signing: await makeSigningKeys(),
    };
    const read = (link: string) => {
      const url = new URL(link);
      expect(url.search).not.toContain(config.viewKey);
      return readLinkParams(url.search, url.hash);
    };
    expect(read(makeViewerLink(config, "announce"))).toMatchObject({
      kind: "public",
      server: config.server,
      room: config.room,
      viewKey: config.viewKey,
      publicKey: config.signing.publicKey,
      view: "announce",
    });
    expect(read(makeViewerLink(config, "spectators"))).toMatchObject({ view: "spectators" });
    expect(read(makeViewerLink(config, "lights"))).toMatchObject({ view: "lights" });
    expect(read(makeRefereeLink(config, "right"))).toMatchObject({ refereeKey: config.refereeKey, seat: "right" });
    expect(read(makeLifterLink(config, 7, "k".repeat(22)))).toMatchObject({ entryId: 7, lifterKey: "k".repeat(22) });
    // Lifter links fit in a QR code that phones read easily.
    expect(makeQrCode(makeLifterLink(config, 7, "k".repeat(22))).length).toBeLessThanOrEqual(65);
  });

  it("refuses servers that aren't on the list", () => {
    const hash = `#via=public&s=${encodeURIComponent("wss://evil.example/mqtt")}&r=abcdefgh12345678&v=${"a".repeat(
      22,
    )}&p=${"b".repeat(87)}`;
    expect(readLinkParams("?live", hash)).toBeNull();
  });

  it("still reads Firebase links from before", () => {
    const params = readLinkParams("?referee&db=https%3A%2F%2Fx.firebaseio.com&meet=abcdef12&key=abcdefgh&seat=left");
    expect(params).toMatchObject({ kind: "firebase", meetCode: "abcdef12", refereeKey: "abcdefgh", seat: "left" });
  });
});
