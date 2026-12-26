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

// The optional live relay: lets people on other devices follow the meet,
// referees decide from their phones, and lifters declare their attempts from
// theirs. It is off unless an organizer switches it on; without it,
// everything else in OpenLifter works as before, offline.
//
// It comes in two kinds:
// - "public": a free public MQTT server passes messages along, with no
//   setup. Everything is encrypted and the meet is signed; see relayCrypto.
// - "firebase": the organizer's own Firebase Realtime Database, through its
//   plain REST and streaming interface, so no Firebase library is needed.
//   The scoring computer writes the meet to
//     meets/<meet code>/state      (anyone with the meet code may read it)
//   and reads referee decisions and lifters' declarations from
//     meets/<meet code>/refs/<referee key>/<left|center|right>
//     meets/<meet code>/decl/<lifter key>
//   The referee and lifter keys are only in their own links, so viewers,
//   who know the meet code, can't send anything.

import { newDefaultEntry } from "./entry";
import { PUBLIC_SERVERS } from "./mqtt";
import { SigningKeys } from "./relayCrypto";

import { Entry, RefereeDecision } from "../types/dataTypes";
import { GlobalState, LiftingState, MeetState } from "../types/stateTypes";

export type RelayKind = "public" | "firebase";

export type RelayConfig = {
  kind: RelayKind;
  live: boolean; // Whether this computer is publishing the meet.
  lifters: boolean; // Whether lifters may declare attempts from their phones.
  refereeKey: string; // Firebase: part of the referees' path. Public: their secret.
  lifterSecret: string; // Each lifter's own key is made from this.
  refereePhones?: boolean; // Referees' phones were in use when sharing stopped.

  // Firebase only.
  databaseUrl: string; // Like https://my-meet-default-rtdb.europe-west1.firebasedatabase.app
  apiKey: string; // Optional: the web API key, to sign in anonymously.
  meetCode: string;

  // Public relay only.
  server: string; // One of PUBLIC_SERVERS, or a local server for testing.
  room: string; // Names the meet's topics on the server.
  viewKey: string; // Decrypts the meet.
  signing: SigningKeys | null; // Signs the meet.
};

export const DEFAULT_RELAY_CONFIG: RelayConfig = {
  kind: "public",
  live: false,
  lifters: false,
  refereeKey: "",
  lifterSecret: "",
  databaseUrl: "",
  apiKey: "",
  meetCode: "",
  server: PUBLIC_SERVERS[0].url,
  room: "",
  viewKey: "",
  signing: null,
};

export const SEATS = ["left", "center", "right"] as const;
export type Seat = (typeof SEATS)[number];

const CONFIG_KEY = "openlifter-relay";

export const loadRelayConfig = (): RelayConfig | null => {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(CONFIG_KEY) ?? "null");
    if (parsed === null || typeof parsed !== "object") return null;
    // Settings saved before the public relay existed are all for Firebase.
    const kind: RelayKind = parsed.kind === "public" || parsed.kind === "firebase" ? parsed.kind : "firebase";
    return { ...DEFAULT_RELAY_CONFIG, ...parsed, kind } as RelayConfig;
  } catch (e) {
    return null;
  }
};

export const saveRelayConfig = (config: RelayConfig | null): void => {
  if (config === null) window.localStorage.removeItem(CONFIG_KEY);
  else window.localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
  window.dispatchEvent(new Event(CONFIG_KEY));
};

export const subscribeRelayConfig = (listener: () => void): (() => void) => {
  window.addEventListener(CONFIG_KEY, listener);
  return () => window.removeEventListener(CONFIG_KEY, listener);
};

// A hard-to-guess code, from the browser's secure random numbers.
export const makeCode = (length: number): string => {
  const alphabet = "abcdefghijkmnpqrstuvwxyz23456789";
  const bytes = new Uint8Array(length);
  window.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
};

// Checks the database address. Firebase databases live on firebaseio.com or
// firebasedatabase.app; a local address is allowed for testing.
export const normalizeDatabaseUrl = (text: string): string | null => {
  try {
    const url = new URL(text.trim());
    const host = url.hostname;
    const isFirebase = host.endsWith(".firebaseio.com") || host.endsWith(".firebasedatabase.app");
    const isLocal = host === "localhost" || host === "127.0.0.1";
    if (!(isFirebase && url.protocol === "https:") && !isLocal) return null;
    return `${url.protocol}//${url.host}`;
  } catch (e) {
    return null;
  }
};

// Signs in anonymously, if the organizer gave an API key, so the database's
// rules can tell the scoring computer and referees from everyone else.
export class RelayAuth {
  apiKey: string;
  idToken: string | null = null;
  refreshToken: string | null = null;
  expiresMs = 0;
  uid: string | null = null;

  constructor(apiKey: string) {
    this.apiKey = apiKey.trim();
  }

  // A valid token, or null when the relay is used without signing in.
  async token(): Promise<string | null> {
    if (this.apiKey === "") return null;
    if (this.idToken !== null && Date.now() < this.expiresMs - 60_000) return this.idToken;

    if (this.refreshToken !== null) {
      const response = await fetch(
        `https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(this.apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(this.refreshToken)}`,
        },
      );
      if (response.ok) {
        const data = await response.json();
        this.idToken = data.id_token;
        this.refreshToken = data.refresh_token;
        this.expiresMs = Date.now() + Number(data.expires_in) * 1000;
        return this.idToken;
      }
    }

    const response = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${encodeURIComponent(this.apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ returnSecureToken: true }),
      },
    );
    if (!response.ok) throw new Error("Anonymous sign-in failed. Is it enabled in the Firebase console?");
    const data = await response.json();
    this.idToken = data.idToken;
    this.refreshToken = data.refreshToken;
    this.uid = data.localId;
    this.expiresMs = Date.now() + Number(data.expiresIn) * 1000;
    return this.idToken;
  }
}

export const restUrl = (databaseUrl: string, path: string, token: string | null): string =>
  `${databaseUrl}/${path}.json${token !== null ? "?auth=" + encodeURIComponent(token) : ""}`;

export const relayWrite = async (
  config: Pick<RelayConfig, "databaseUrl">,
  auth: RelayAuth,
  method: "PUT" | "PATCH" | "DELETE",
  path: string,
  body?: unknown,
): Promise<void> => {
  const response = await fetch(restUrl(config.databaseUrl, path, await auth.token()), {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`The relay refused the update (${response.status}).`);
};

// --- Publishing the meet ---------------------------------------------------

// The meet as published: one key per piece that changes on its own, so a
// change sends only what changed. Lifters are keyed "e<id>", because the
// database would turn plain number keys into a list.
export const makePublishedPieces = (state: GlobalState): { [path: string]: unknown } => {
  const pieces: { [path: string]: unknown } = {
    meet: state.meet,
    lifting: {
      ...state.lifting,
      // The database can't keep empty slots in a list.
      refereeLights:
        state.lifting.refereeLights === null
          ? null
          : {
              attemptKey: state.lifting.refereeLights.attemptKey,
              decisions: state.lifting.refereeLights.decisions.map((d) => d ?? "none"),
            },
    },
    language: state.language,
  };
  for (const entry of state.registration.entries) pieces[`entries/e${entry.id}`] = entry;
  return pieces;
};

// What changed since the last publish, as a multi-path update. Pieces that
// are gone are set to null, which deletes them.
export const diffPieces = (
  previous: Map<string, string>,
  next: { [path: string]: unknown },
): { patch: { [path: string]: unknown }; published: Map<string, string> } => {
  const patch: { [path: string]: unknown } = {};
  const published = new Map<string, string>();
  for (const [path, value] of Object.entries(next)) {
    const json = JSON.stringify(value);
    published.set(path, json);
    if (previous.get(path) !== json) patch[path] = value;
  }
  previous.forEach((_, path) => {
    if (!published.has(path)) patch[path] = null;
  });
  return { patch, published };
};

// --- Following the meet ----------------------------------------------------

type Tree = { [key: string]: any };

// Applies a streamed change at a path like "/entries/e3" to a local copy.
export const applyAtPath = (tree: Tree | null, path: string, value: unknown, merge: boolean): Tree | null => {
  const parts = path.split("/").filter((p) => p !== "");
  if (parts.length === 0) {
    if (merge) {
      let result: Tree | null = tree ?? {};
      for (const [key, child] of Object.entries((value as Tree) ?? {})) result = applyAtPath(result, key, child, false);
      return result;
    }
    return value === null || typeof value !== "object" ? null : { ...(value as Tree) };
  }
  const root: Tree = { ...(tree ?? {}) };
  let node = root;
  for (let i = 0; i < parts.length - 1; i++) {
    const child = node[parts[i]];
    node[parts[i]] = child !== null && typeof child === "object" ? { ...child } : {};
    node = node[parts[i]];
  }
  const last = parts[parts.length - 1];
  if (merge && value !== null && typeof value === "object") {
    const merged = applyAtPath(node[last] ?? {}, "/", value, true);
    node[last] = merged;
  } else if (value === null) {
    delete node[last];
  } else {
    node[last] = value;
  }
  return root;
};

// Rebuilds a full meet from what the relay holds. The database drops empty
// lists, so every piece is laid over its defaults.
export const makeStateFromRelay = (tree: Tree, base: GlobalState): GlobalState => {
  const meet: MeetState = { ...base.meet, ...(tree.meet ?? {}) };
  const relayLifting = tree.lifting ?? {};
  const lights = relayLifting.refereeLights;
  const lifting: LiftingState = {
    ...base.lifting,
    ...relayLifting,
    declarationClocks: relayLifting.declarationClocks ?? [],
    judgmentHistory: relayLifting.judgmentHistory ?? [],
    refereeLights:
      lights && typeof lights.attemptKey === "string"
        ? {
            attemptKey: lights.attemptKey,
            decisions: [0, 1, 2].map((i) => {
              const d = lights.decisions?.[i];
              return d === "good" || d === "bad" ? d : null;
            }),
          }
        : null,
  };

  const entries: Array<Entry> = Object.values(tree.entries ?? {})
    .filter((e: any) => e !== null && typeof e === "object" && typeof e.id === "number")
    .map((e: any) => ({ ...newDefaultEntry(e.id), ...e }))
    .sort((a, b) => a.id - b.id);
  const lookup: { [id: number]: number } = {};
  entries.forEach((e, i) => (lookup[e.id] = i));

  return {
    ...base,
    meet,
    lifting,
    language: typeof tree.language === "string" ? tree.language : base.language,
    registration: {
      ...base.registration,
      entries,
      lookup,
      nextEntryId: entries.length > 0 ? entries[entries.length - 1].id + 1 : 0,
    },
  } as GlobalState;
};

// Follows a path in the database as it changes. Reconnects with a fresh
// token when the old one expires. Returns a function that stops following.
export const followPath = (
  databaseUrl: string,
  path: string,
  auth: RelayAuth | null,
  onChange: (tree: Tree | null) => void,
  onError: (message: string) => void,
): (() => void) => {
  let tree: Tree | null = null;
  let source: EventSource | null = null;
  let stopped = false;

  const open = async () => {
    if (stopped) return;
    let token: string | null = null;
    try {
      token = auth !== null ? await auth.token() : null;
    } catch (e) {
      onError(String(e));
    }
    source = new EventSource(restUrl(databaseUrl, path, token));
    const handle = (merge: boolean) => (event: MessageEvent) => {
      const data = JSON.parse(event.data);
      if (data === null) return;
      tree = applyAtPath(tree, data.path, data.data, merge);
      onChange(tree);
    };
    source.addEventListener("put", handle(false) as EventListener);
    source.addEventListener("patch", handle(true) as EventListener);
    const reopen = () => {
      source?.close();
      window.setTimeout(open, 1000);
    };
    source.addEventListener("auth_revoked", reopen);
    source.addEventListener("cancel", () => {
      onError("The relay refused to share this meet. Check the database rules.");
      reopen();
    });
    source.onerror = () => onError("");
  };

  open();
  return () => {
    stopped = true;
    source?.close();
  };
};

// A referee's decision, as stored by their phone.
export type RelayDecision = { decision: RefereeDecision; attemptKey: string; at: number };

export const readRelayDecision = (x: unknown): RelayDecision | null => {
  if (x === null || typeof x !== "object") return null;
  const d = x as { [key: string]: unknown };
  if ((d.decision !== "good" && d.decision !== "bad") || typeof d.attemptKey !== "string") return null;
  return { decision: d.decision, attemptKey: d.attemptKey, at: Number(d.at) || 0 };
};

// The database rules to paste into the Firebase console: anyone with the meet
// code may watch; only signed-in devices may write; the first one to publish
// a meet owns it.
export const RECOMMENDED_RULES = `{
  "rules": {
    "meets": {
      "$meet": {
        "owner": {
          ".read": true,
          ".write": "auth != null && !data.exists() && newData.val() === auth.uid"
        },
        "state": {
          ".read": true,
          ".write": "auth != null && root.child('meets').child($meet).child('owner').val() === auth.uid"
        },
        "refs": {
          "$key": {
            ".read": "auth != null",
            ".write": "auth != null"
          }
        },
        "decl": {
          ".read": "auth != null && root.child('meets').child($meet).child('owner').val() === auth.uid",
          "$key": {
            ".write": "auth != null"
          }
        }
      }
    }
  }
}`;

// --- Links -----------------------------------------------------------------

export type LiveView = "overlay" | "announce" | "results" | "lights" | "spectators";

const appBaseUrl = (): string => {
  const base = process.env.REACT_APP_ROUTER_BASENAME || "/";
  return window.location.origin + (base.endsWith("/") ? base : base + "/");
};

// The server, as written in a link: its place in PUBLIC_SERVERS, or a local
// address for testing.
const serverInLink = (server: string): string => {
  const index = PUBLIC_SERVERS.findIndex((s) => s.url === server);
  return index !== -1 ? String(index) : encodeURIComponent(server);
};

const readServer = (text: string): string | null => {
  if (/^[0-9]+$/.test(text)) return PUBLIC_SERVERS[Number(text)]?.url ?? null;
  try {
    const url = new URL(text);
    const isLocal = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    return isLocal && (url.protocol === "ws:" || url.protocol === "wss:") ? text : null;
  } catch (e) {
    return null;
  }
};

// What every link needs to follow the meet. It all goes after "#", so the
// keys never reach a web server's logs.
const followParams = (config: RelayConfig): string =>
  config.kind === "public"
    ? `via=public&s=${serverInLink(config.server)}&r=${config.room}&v=${config.viewKey}` +
      `&p=${config.signing?.publicKey ?? ""}`
    : `db=${encodeURIComponent(config.databaseUrl)}&meet=${config.meetCode}` +
      (config.apiKey.trim() !== "" ? `&k=${encodeURIComponent(config.apiKey.trim())}` : "");

// A link for viewers: the stream overlay, the warm-up screen or the results.
export const makeViewerLink = (config: RelayConfig, view: LiveView): string =>
  `${appBaseUrl()}?live#${followParams(config)}&view=${view}`;

// A referee's link. It carries the referee key, so share it only with them.
export const makeRefereeLink = (config: RelayConfig, seat: Seat): string =>
  `${appBaseUrl()}?referee#${followParams(config)}&key=${config.refereeKey}&seat=${seat}`;

// The self-service tablet's link. It carries the meet's lifter secret, so it
// can declare for any lifter: keep it on the tablet at the scoring table.
export const makeKioskLink = (config: RelayConfig): string =>
  `${appBaseUrl()}?kiosk#${followParams(config)}&ls=${config.lifterSecret}`;

// A lifter's link, with their own key from deriveLifterSecret().
export const makeLifterLink = (config: RelayConfig, entryId: number, lifterKey: string): string =>
  `${appBaseUrl()}?lifter#${followParams(config)}&e=${entryId}&l=${lifterKey}`;

export type LinkParams = {
  kind: RelayKind;
  databaseUrl: string;
  meetCode: string;
  apiKey: string;
  server: string;
  room: string;
  viewKey: string;
  publicKey: string;
  refereeKey: string;
  seat: Seat | null;
  view: LiveView;
  entryId: number | null;
  lifterKey: string;
  lifterSecret: string; // Only in the self-service tablet's link.
};

const KEY = /^[A-Za-z0-9_-]{6,43}$/;

// Reads a viewer's, referee's or lifter's link: what follows "?" and "#".
// Returns null if it isn't usable.
export const readLinkParams = (search: string, hash = ""): LinkParams | null => {
  const params = new URLSearchParams(search.replace(/^\?/, "") + "&" + hash.replace(/^#/, ""));
  const get = (name: string): string => params.get(name) ?? "";
  const seat = get("seat");
  const view = get("view");
  const entryId = get("e");
  const common = {
    refereeKey: KEY.test(get("key")) ? get("key") : "",
    seat: SEATS.find((s) => s === seat) ?? null,
    view: (["announce", "results", "lights", "spectators"].includes(view ?? "") ? view : "overlay") as LiveView,
    entryId: /^[0-9]{1,9}$/.test(entryId) ? Number(entryId) : null,
    lifterKey: KEY.test(get("l")) ? get("l") : "",
    lifterSecret: KEY.test(get("ls")) ? get("ls") : "",
  };

  if (get("via") === "public") {
    const server = readServer(get("s"));
    const room = get("r");
    if (server === null || !/^[a-z0-9]{8,40}$/.test(room)) return null;
    if (!/^[A-Za-z0-9_-]{22}$/.test(get("v")) || !/^[A-Za-z0-9_-]{80,100}$/.test(get("p"))) return null;
    return {
      ...common,
      kind: "public",
      databaseUrl: "",
      meetCode: "",
      apiKey: "",
      server,
      room,
      viewKey: get("v"),
      publicKey: get("p"),
    };
  }

  const databaseUrl = normalizeDatabaseUrl(get("db"));
  const meetCode = get("meet");
  if (databaseUrl === null || !/^[a-z0-9]{6,40}$/.test(meetCode)) return null;
  return {
    ...common,
    kind: "firebase",
    databaseUrl,
    meetCode,
    apiKey: get("k"),
    server: "",
    room: "",
    viewKey: "",
    publicKey: "",
  };
};
