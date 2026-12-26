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

// Connections to the live relay, the same whichever kind it is:
// - the scoring computer (the host) publishes the meet and receives referee
//   decisions and lifters' declarations;
// - viewers, referees and lifters (followers) receive the meet, and referees
//   and lifters send.

import { MqttClient } from "./mqtt";
import {
  applyAtPath,
  followPath,
  LinkParams,
  readRelayDecision,
  RelayAuth,
  RelayConfig,
  RelayDecision,
  relayWrite,
  Seat,
  SEATS,
} from "./relay";
import { deriveLifterSecret, seal, sign, unseal, verify } from "./relayCrypto";

type Tree = { [key: string]: any };
export type Patch = { [path: string]: unknown };

export type ConnectionStatus = { connected: boolean; error: string };

// --- Host ------------------------------------------------------------------

export type HostOptions = {
  referees: boolean; // Listen for referees' phones.
  lifters: boolean; // Listen for lifters' declarations.
  entryIds: () => Array<number>; // The lifters there are, to work out their keys.
  onReferee: (seat: Seat, decision: RelayDecision) => void;
  onDeclaration: (entryId: number, declaration: unknown) => void;
  onStatus: (status: ConnectionStatus) => void;
};

export interface HostConnection {
  // Sends changed pieces of the meet; a null piece is gone. Returns whether
  // it was sent, so a failed piece is sent again next time.
  publish(patch: Patch): Promise<boolean>;
  // Removes the meet from the relay, as far as it can.
  clear(paths: Array<string>): Promise<void>;
  // Removes a lifter's declaration once handled, so it isn't handled again.
  acknowledge(entryId: number): void;
  close(): void;
}

export const startHost = (config: RelayConfig, options: HostOptions): HostConnection =>
  config.kind === "public" ? startPublicHost(config, options) : startFirebaseHost(config, options);

const errorText = (e: unknown): string => String(e instanceof Error ? e.message : e);

// Lifters' keys, worked out once each.
class LifterKeys {
  secret: string;
  byEntry = new Map<number, Promise<string>>();

  constructor(secret: string) {
    this.secret = secret;
  }

  of(entryId: number): Promise<string> {
    let key = this.byEntry.get(entryId);
    if (key === undefined) {
      key = deriveLifterSecret(this.secret, entryId);
      this.byEntry.set(entryId, key);
    }
    return key;
  }

  // The lifter whose key this is, if any.
  async find(key: string, entryIds: Array<number>): Promise<number | null> {
    for (const id of entryIds) if ((await this.of(id)) === key) return id;
    return null;
  }
}

const startFirebaseHost = (config: RelayConfig, options: HostOptions): HostConnection => {
  const auth = new RelayAuth(config.apiKey);
  const stops: Array<() => void> = [];
  const lifterKeys = new LifterKeys(config.lifterSecret);
  const reportError = (error: string) => error !== "" && options.onStatus({ connected: false, error });

  // With sign-in, the first device to publish a meet becomes its owner.
  const claimed = (async () => {
    if (auth.apiKey === "") return;
    try {
      await auth.token();
      await relayWrite(config, auth, "PUT", `meets/${config.meetCode}/owner`, auth.uid);
    } catch (e) {
      // Already owned, by this device from an earlier session or by another.
    }
  })();

  if (options.referees) {
    stops.push(
      followPath(
        config.databaseUrl,
        `meets/${config.meetCode}/refs/${config.refereeKey}`,
        auth,
        (tree) =>
          SEATS.forEach((seat) => {
            const decision = readRelayDecision(tree?.[seat]);
            if (decision !== null) options.onReferee(seat, decision);
          }),
        reportError,
      ),
    );
  }

  if (options.lifters && config.lifterSecret !== "") {
    stops.push(
      followPath(
        config.databaseUrl,
        `meets/${config.meetCode}/decl`,
        auth,
        async (tree) => {
          for (const [key, value] of Object.entries(tree ?? {})) {
            const entryId = await lifterKeys.find(key, options.entryIds());
            if (entryId !== null) options.onDeclaration(entryId, value);
          }
        },
        reportError,
      ),
    );
  }

  return {
    publish: async (patch) => {
      await claimed;
      try {
        await relayWrite(config, auth, "PATCH", `meets/${config.meetCode}/state`, patch);
        options.onStatus({ connected: true, error: "" });
        return true;
      } catch (e) {
        options.onStatus({ connected: false, error: errorText(e) });
        return false;
      }
    },
    clear: async () => {
      // The meet stays in the organizer's own database, for them to manage.
    },
    acknowledge: (entryId) => {
      lifterKeys
        .of(entryId)
        .then((key) => relayWrite(config, auth, "DELETE", `meets/${config.meetCode}/decl/${key}`))
        .catch(() => undefined);
    },
    close: () => stops.forEach((stop) => stop()),
  };
};

const topicBase = (room: string): string => `openlifter/${room}`;

// How long Stop Sharing waits for a connection that is still starting.
const CLEAR_WAIT_MS = 8000;

// What is signed for one piece of the meet: where it goes, when it was
// made, and the sealed piece, so an old or moved piece can't pass as new.
const signedText = (topic: string, at: number, sealed: string): string => `${topic}\n${at}\n${sealed}`;

const startPublicHost = (config: RelayConfig, options: HostOptions): HostConnection => {
  const base = topicBase(config.room);
  const lifterKeys = new LifterKeys(config.lifterSecret);
  let lastAt = 0;

  const handleMessage = async (topic: string, payload: string) => {
    if (payload === "") return;
    const [, kind, which] = topic.slice(base.length).split("/");
    if (kind === "r" && options.referees) {
      const seat = SEATS.find((s) => s === which);
      const value = (await unseal(config.refereeKey, payload)) as Tree | null;
      const decision = readRelayDecision(value);
      // The seat is sealed in too, so a decision can't be moved to another seat.
      if (seat !== undefined && decision !== null && value?.seat === seat) options.onReferee(seat, decision);
    } else if (kind === "d" && options.lifters && /^[0-9]+$/.test(which ?? "")) {
      const entryId = Number(which);
      if (!options.entryIds().includes(entryId)) return;
      const value = await unseal(await lifterKeys.of(entryId), payload);
      if (value !== null) options.onDeclaration(entryId, value);
    }
  };

  const client = new MqttClient(config.server, handleMessage, (status) =>
    options.onStatus({ connected: status === "connected", error: "" }),
  );
  if (options.referees) client.subscribe(`${base}/r/+`);
  if (options.lifters && config.lifterSecret !== "") client.subscribe(`${base}/d/+`);

  return {
    publish: async (patch) => {
      const signing = config.signing;
      if (signing === null || client.status !== "connected") return false;
      // Make every message before sending any, so a meet never goes out half-made.
      const messages: Array<[string, string]> = [];
      for (const [path, value] of Object.entries(patch)) {
        const topic = `${base}/s/${path}`;
        if (value === null) {
          messages.push([topic, ""]);
          continue;
        }
        const at = Math.max(Date.now(), lastAt + 1);
        lastAt = at;
        const sealed = await seal(config.viewKey, value);
        const signature = await sign(signing.privateKey, signedText(topic, at, sealed));
        messages.push([topic, JSON.stringify({ t: at, c: sealed, g: signature })]);
      }
      return messages.every(([topic, payload]) => client.publish(topic, payload, true));
    },
    clear: async (paths) => {
      // A connection made a moment ago may not be up yet: messages sent
      // before then would be lost, and the meet left on the server.
      for (let waited = 0; client.status !== "connected" && waited < CLEAR_WAIT_MS; waited += 100) {
        await new Promise((resolve) => window.setTimeout(resolve, 100));
      }
      // An empty retained message makes the server forget the last one.
      paths.forEach((path) => client.publish(`${base}/s/${path}`, "", true));
      SEATS.forEach((seat) => client.publish(`${base}/r/${seat}`, "", true));
      options.entryIds().forEach((id) => {
        client.publish(`${base}/d/${id}`, "", true);
        // Answers may be left from before a reload, which this page never sent.
        client.publish(`${base}/s/replies/e${id}`, "", true);
      });
      await new Promise((resolve) => window.setTimeout(resolve, 500));
    },
    // An empty retained message makes the server forget the declaration.
    acknowledge: (entryId) => client.publish(`${base}/d/${entryId}`, "", true),
    close: () => client.close(),
  };
};

// --- Followers -------------------------------------------------------------

export interface FollowerConnection {
  sendReferee(seat: Seat, decision: RelayDecision): Promise<void>;
  sendDeclaration(declaration: unknown): Promise<void>;
  close(): void;
}

export const startFollower = (
  link: LinkParams,
  onTree: (tree: Tree | null) => void,
  onStatus: (status: ConnectionStatus) => void,
): FollowerConnection =>
  link.kind === "public" ? startPublicFollower(link, onTree, onStatus) : startFirebaseFollower(link, onTree, onStatus);

const startFirebaseFollower = (
  link: LinkParams,
  onTree: (tree: Tree | null) => void,
  onStatus: (status: ConnectionStatus) => void,
): FollowerConnection => {
  const auth = new RelayAuth(link.apiKey);
  const stop = followPath(
    link.databaseUrl,
    `meets/${link.meetCode}/state`,
    null,
    (tree) => {
      onStatus({ connected: true, error: "" });
      onTree(tree);
    },
    (error) => onStatus({ connected: false, error }),
  );
  return {
    sendReferee: (seat, decision) =>
      relayWrite(link, auth, "PUT", `meets/${link.meetCode}/refs/${link.refereeKey}/${seat}`, decision),
    sendDeclaration: (declaration) =>
      relayWrite(link, auth, "PUT", `meets/${link.meetCode}/decl/${link.lifterKey}`, declaration),
    close: stop,
  };
};

const startPublicFollower = (
  link: LinkParams,
  onTree: (tree: Tree | null) => void,
  onStatus: (status: ConnectionStatus) => void,
): FollowerConnection => {
  const base = topicBase(link.room);
  const statePrefix = `${base}/s/`;
  let tree: Tree | null = null;
  const newest = new Map<string, number>(); // Piece to when its newest version was made.

  const handleMessage = async (topic: string, payload: string) => {
    if (!topic.startsWith(statePrefix)) return;
    const path = topic.slice(statePrefix.length);
    if (payload === "") {
      tree = applyAtPath(tree, path, null, false);
      onTree(tree);
      return;
    }
    let message: { t: number; c: string; g: string };
    try {
      message = JSON.parse(payload);
    } catch (e) {
      return;
    }
    if (typeof message.t !== "number" || typeof message.c !== "string" || typeof message.g !== "string") return;
    if (!(await verify(link.publicKey, signedText(topic, message.t, message.c), message.g))) return;
    const value = await unseal(link.viewKey, message.c);
    if (value === null || message.t < (newest.get(path) ?? 0)) return;
    newest.set(path, message.t);
    tree = applyAtPath(tree, path, value, false);
    onTree(tree);
  };

  const client = new MqttClient(link.server, handleMessage, (status) =>
    onStatus({ connected: status === "connected", error: "" }),
  );
  client.subscribe(`${base}/s/#`);

  const send = (topic: string, payload: string) => {
    if (!client.publish(topic, payload, true)) throw new Error("Not connected. Check this device's internet.");
  };

  return {
    sendReferee: async (seat, decision) =>
      send(`${base}/r/${seat}`, await seal(link.refereeKey, { ...decision, seat })),
    sendDeclaration: async (declaration) => send(`${base}/d/${link.entryId}`, await seal(link.lifterKey, declaration)),
    close: () => client.close(),
  };
};
