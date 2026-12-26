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

import rootReducer from "../reducers/rootReducer";
import { setSport } from "../actions/meetSetupActions";
import { refereeDecision } from "../actions/liftingActions";
import { newDefaultEntry } from "./entry";
import { applyAtPath, diffPieces, makePublishedPieces, makeStateFromRelay, normalizeDatabaseUrl } from "./relay";

import { GlobalState } from "../types/stateTypes";

// What the database does to stored JSON: empty lists and nulls vanish.
const likeFirebase = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    if (value.length === 0) return undefined;
    return value.map(likeFirebase);
  }
  if (value !== null && typeof value === "object") {
    const out: { [key: string]: unknown } = {};
    for (const [k, v] of Object.entries(value)) {
      const kept = likeFirebase(v);
      if (kept !== undefined && kept !== null) out[k] = kept;
    }
    return Object.keys(out).length > 0 ? out : undefined;
  }
  return value;
};

const makeState = (): GlobalState => {
  let state: GlobalState = rootReducer(undefined, { type: "@@INIT" } as any);
  state = rootReducer(state, setSport("streetlifting"));
  const entries = [
    { ...newDefaultEntry(0), name: "Anna", events: ["MPIS" as const], muscleupKg: [10, 0, 0, 0, 0] },
    { ...newDefaultEntry(3), name: "Bartek", divisions: [] },
  ];
  state = { ...state, registration: { nextEntryId: 4, entries, lookup: { 0: 0, 3: 1 } } };
  return rootReducer(state, refereeDecision(2, "good", "0-M-1"));
};

describe("relay", () => {
  it("accepts only Firebase databases, or a local one for testing", () => {
    expect(normalizeDatabaseUrl("https://meet-default-rtdb.europe-west1.firebasedatabase.app/")).toEqual(
      "https://meet-default-rtdb.europe-west1.firebasedatabase.app",
    );
    expect(normalizeDatabaseUrl("https://x.firebaseio.com/meets")).toEqual("https://x.firebaseio.com");
    expect(normalizeDatabaseUrl("http://x.firebaseio.com")).toBeNull();
    expect(normalizeDatabaseUrl("https://evil.example.com")).toBeNull();
    expect(normalizeDatabaseUrl("http://localhost:4555")).toEqual("http://localhost:4555");
    expect(normalizeDatabaseUrl("not a url")).toBeNull();
  });

  it("sends only what changed", () => {
    const state = makeState();
    const first = diffPieces(new Map(), makePublishedPieces(state));
    expect(Object.keys(first.patch).sort()).toEqual(["entries/e0", "entries/e3", "language", "lifting", "meet"]);

    const renamed = {
      ...state,
      registration: {
        ...state.registration,
        entries: [{ ...state.registration.entries[0], name: "Anna N." }],
        lookup: { 0: 0 },
      },
    };
    const second = diffPieces(first.published, makePublishedPieces(renamed));
    expect(second.patch).toEqual({ "entries/e0": renamed.registration.entries[0], "entries/e3": null });
  });

  it("rebuilds the meet a viewer sees, even after the database drops empty lists", () => {
    const state = makeState();
    let tree = null;
    const { patch } = diffPieces(new Map(), makePublishedPieces(state));
    tree = applyAtPath(tree, "/", likeFirebase(patch), true);
    const base: GlobalState = rootReducer(undefined, { type: "@@INIT" } as any);
    const rebuilt = makeStateFromRelay(tree ?? {}, base);

    expect(rebuilt.meet.sport).toEqual("streetlifting");
    expect(rebuilt.registration.entries.map((e) => [e.id, e.name, e.divisions])).toEqual([
      [0, "Anna", []],
      [3, "Bartek", []],
    ]);
    expect(rebuilt.registration.lookup).toEqual({ 0: 0, 3: 1 });
    expect(rebuilt.lifting.refereeLights).toEqual({ attemptKey: "0-M-1", decisions: [null, null, "good"] });
    expect(rebuilt.lifting.declarationClocks).toEqual([]);
  });

  it("applies streamed changes at their paths", () => {
    let tree = applyAtPath(null, "/", { meet: { name: "A" }, entries: { e1: { id: 1 } } }, false);
    tree = applyAtPath(tree, "/entries/e2", { id: 2 }, false);
    tree = applyAtPath(tree, "/", { "entries/e1": null, meet: { name: "B" } }, true);
    expect(tree).toEqual({ meet: { name: "B" }, entries: { e2: { id: 2 } } });
  });
});
