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
import { setSport, updateMeet } from "../actions/meetSetupActions";
import { enterAttempt } from "../actions/liftingActions";
import {
  formatClock,
  getPendingDeclarations,
  getTimedOutDeclarations,
  startDeclarationClock,
} from "./declarationClock";
import { BODYWEIGHT_ATTEMPT_KG } from "./sport";
import { newDefaultEntry } from "./entry";
import { migrateState } from "./migrate";

import { MarkLiftAction } from "../types/actionTypes";
import { Entry } from "../types/dataTypes";
import { GlobalState } from "../types/stateTypes";

const mark = (entryId: number, attempt: number, success: boolean, atMs: number): MarkLiftAction => ({
  type: "MARK_LIFT",
  entryId,
  lift: "M",
  attemptOneIndexed: attempt,
  success,
  atMs,
});

const makeState = (timerSeconds: number): GlobalState => {
  let state: GlobalState = rootReducer(undefined, { type: "@@INIT" } as any);
  state = rootReducer(state, setSport("streetlifting"));
  state = rootReducer(state, updateMeet({ declarationTimerSeconds: timerSeconds }));
  const entries: Array<Entry> = [
    { ...newDefaultEntry(0), name: "Anna", events: ["MPIS"], muscleupKg: [10, 0, 0, 0, 0] },
    { ...newDefaultEntry(1), name: "Bartek", events: ["MPIS"], muscleupKg: [15, 0, 0, 0, 0] },
  ];
  return { ...state, registration: { nextEntryId: 2, entries, lookup: { 0: 0, 1: 1 } } };
};

describe("declaration clock", () => {
  it("starts when the 1st or 2nd attempt is judged, not the 3rd", () => {
    let clocks = startDeclarationClock([], mark(0, 1, true, 1000));
    expect(clocks).toEqual([{ entryId: 0, lift: "M", attemptOneIndexed: 2, startedMs: 1000 }]);

    // Judging the 2nd attempt replaces the lifter's clock.
    clocks = startDeclarationClock(clocks, mark(0, 2, false, 5000));
    expect(clocks).toEqual([{ entryId: 0, lift: "M", attemptOneIndexed: 3, startedMs: 5000 }]);

    expect(startDeclarationClock(clocks, mark(0, 3, true, 9000))).toEqual([]);
  });

  it("counts down until the next attempt is declared", () => {
    let state = makeState(60);
    state = rootReducer(state, mark(0, 1, true, 0));
    state = rootReducer(state, mark(1, 1, false, 20_000));

    // Bartek, judged later, has longer left; Anna is listed first.
    const pending = getPendingDeclarations(state, 30_000);
    expect(pending.map((p) => [p.entry.name, p.attemptOneIndexed, p.secondsLeft])).toEqual([
      ["Anna", 2, 30],
      ["Bartek", 2, 50],
    ]);

    // Once Anna declares, only Bartek's clock is left.
    state = rootReducer(state, enterAttempt(0, "M", 2, 12.5));
    expect(getPendingDeclarations(state, 30_000).map((p) => p.entry.name)).toEqual(["Bartek"]);

    // Bartek's time runs out at 80 seconds.
    expect(getPendingDeclarations(state, 80_000)[0].secondsLeft).toEqual(0);
  });

  it("sets the attempt when time runs out: +2.5 kg after a good lift, the same after a miss", () => {
    let state = makeState(60);
    state = rootReducer(state, mark(0, 1, true, 0)); // Anna made 10 kg.
    state = rootReducer(state, mark(1, 1, false, 0)); // Bartek missed 15 kg.

    expect(getTimedOutDeclarations(state, 59_000)).toEqual([]);
    const timedOut = getTimedOutDeclarations(state, 60_000);
    expect(timedOut.map((d) => [d.entryId, d.attemptOneIndexed, d.weightKg])).toEqual([
      [0, 2, 12.5],
      [1, 2, 15],
    ]);

    // What the Lifting page does with them.
    for (const d of timedOut) {
      state = rootReducer(state, enterAttempt(d.entryId, d.lift, d.attemptOneIndexed, d.weightKg, true));
    }
    expect(state.registration.entries.map((e) => e.muscleupKg[1])).toEqual([12.5, 15]);
    expect(getTimedOutDeclarations(state, 61_000)).toEqual([]);

    // The weights that were set show for a short while.
    const shown = getPendingDeclarations(state, 61_000);
    expect(shown.map((p) => [p.entry.name, p.timedOut])).toEqual([
      ["Anna", true],
      ["Bartek", true],
    ]);
    expect(getPendingDeclarations(state, 80_000)).toEqual([]);
  });

  it("adds 2.5 kg to a good bodyweight attempt, and keeps a missed one at bodyweight", () => {
    let state = makeState(60);
    const entries = state.registration.entries.map((e) => ({
      ...e,
      muscleupKg: [BODYWEIGHT_ATTEMPT_KG, 0, 0, 0, 0],
    }));
    state = { ...state, registration: { ...state.registration, entries } };
    state = rootReducer(state, mark(0, 1, true, 0));
    state = rootReducer(state, mark(1, 1, false, 0));
    expect(getTimedOutDeclarations(state, 60_000).map((d) => d.weightKg)).toEqual([2.5, BODYWEIGHT_ATTEMPT_KG]);
  });

  it("gives 5 lb more in a meet in pounds", () => {
    let state = makeState(60);
    state = rootReducer(state, updateMeet({ inKg: false }));
    state = rootReducer(state, mark(0, 1, true, 0));
    expect(getTimedOutDeclarations(state, 60_000)[0].weightKg).toBeCloseTo(10 + 2.26796, 4);
  });

  it("shows nothing when the clock is off", () => {
    let state = makeState(0);
    state = rootReducer(state, mark(0, 1, true, 0));
    expect(getPendingDeclarations(state, 1000)).toEqual([]);
  });

  it("formats the time left", () => {
    expect(formatClock(60)).toEqual("1:00");
    expect(formatClock(42)).toEqual("0:42");
    expect(formatClock(-5)).toEqual("0:00");
  });

  it("fills in the clock for older saved meets", () => {
    const old: any = makeState(60);
    delete old.meet.declarationTimerSeconds;
    delete old.lifting.declarationClocks;
    const migrated = migrateState(old as GlobalState);
    expect(migrated.meet.declarationTimerSeconds).toEqual(0);
    expect(migrated.lifting.declarationClocks).toEqual([]);
  });
});
