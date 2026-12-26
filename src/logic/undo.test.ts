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
import { enterAttempt, markLift, undoLift } from "../actions/liftingActions";
import { newDefaultEntry } from "./entry";

import { GlobalState } from "../types/stateTypes";

const makeState = (): GlobalState => {
  let state: GlobalState = rootReducer(undefined, { type: "@@INIT" } as any);
  state = rootReducer(state, setSport("streetlifting"));
  state = rootReducer(state, updateMeet({ declarationTimerSeconds: 60 }));
  const entries = [{ ...newDefaultEntry(0), name: "Anna", events: ["MPIS" as const], muscleupKg: [10, 0, 0, 0, 0] }];
  return { ...state, registration: { nextEntryId: 1, entries, lookup: { 0: 0 } } };
};

describe("undo", () => {
  it("takes back the latest decision and puts the lifter back up", () => {
    let state = rootReducer(makeState(), markLift(0, "M", 1, false));
    expect(state.registration.entries[0].muscleupStatus[0]).toEqual(-1);
    expect(state.lifting.declarationClocks).toHaveLength(1);

    state = rootReducer(state, undoLift(0, "M", 1));
    expect(state.registration.entries[0].muscleupStatus[0]).toEqual(0);
    expect(state.lifting.declarationClocks).toEqual([]);
    expect(state.lifting.judgmentHistory).toEqual([]);
    expect(state.lifting.overrideEntryId).toEqual(0);
    expect(state.lifting.overrideAttempt).toEqual(1);
  });

  it("undoes decisions one after another, latest first", () => {
    let state = rootReducer(makeState(), markLift(0, "M", 1, true));
    state = rootReducer(state, enterAttempt(0, "M", 2, 12.5));
    state = rootReducer(state, markLift(0, "M", 2, true));
    expect(state.lifting.judgmentHistory.map((j) => j.attemptOneIndexed)).toEqual([1, 2]);
    state = rootReducer(state, undoLift(0, "M", 2));
    expect(state.lifting.judgmentHistory.map((j) => j.attemptOneIndexed)).toEqual([1]);
    expect(state.registration.entries[0].muscleupStatus.slice(0, 2)).toEqual([1, 0]);
  });
});

describe("entering an attempt", () => {
  it("replaces the entry instead of changing it, so views showing it update", () => {
    const before = makeState();
    const after = rootReducer(before, enterAttempt(0, "M", 2, 12.5));
    expect(after.registration.entries[0]).not.toBe(before.registration.entries[0]);
    expect(before.registration.entries[0].muscleupKg[1]).toEqual(0);
    expect(after.registration.entries[0].muscleupKg[1]).toEqual(12.5);
  });
});
