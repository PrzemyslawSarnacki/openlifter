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
import { markLift } from "../actions/liftingActions";
import { newDefaultEntry } from "./entry";
import { getAttemptsBefore, getFineStep, getQuickAttempts } from "./quickAttempts";

import { GlobalState } from "../types/stateTypes";

// Three lifters with muscle-up openers of 10, 20 and 30 kg.
const makeState = (): GlobalState => {
  let state: GlobalState = rootReducer(undefined, { type: "@@INIT" } as any);
  state = rootReducer(state, setSport("streetlifting"));
  const entries = [10, 20, 30].map((kg, id) => ({
    ...newDefaultEntry(id),
    name: "Lifter " + id,
    events: ["MPIS" as const],
    muscleupKg: [kg, 0, 0, 0, 0],
  }));
  return { ...state, registration: { nextEntryId: 3, entries, lookup: { 0: 0, 1: 1, 2: 2 } } };
};

describe("one-tap attempts", () => {
  it("offers the usual jumps after a good lift, and the same weight first after a miss", () => {
    let state = rootReducer(makeState(), markLift(0, "M", 1, true));
    expect(getQuickAttempts(state.meet, state.registration.entries[0], "M", 2)).toEqual([
      { label: "+1.25", same: false, value: 11.25 },
      { label: "+2.5", same: false, value: 12.5 },
      { label: "+5", same: false, value: 15 },
    ]);

    state = rootReducer(state, markLift(1, "M", 1, false));
    expect(getQuickAttempts(state.meet, state.registration.entries[1], "M", 2)[0]).toEqual({
      label: "",
      same: true,
      value: 20,
    });
  });

  it("offers nothing for a first attempt", () => {
    const state = makeState();
    expect(getQuickAttempts(state.meet, state.registration.entries[0], "M", 1)).toEqual([]);
  });

  it("uses bigger steps for powerlifting and pounds", () => {
    const state = makeState();
    expect(getFineStep(state.meet)).toBe(1.25);
    expect(getFineStep({ sport: "powerlifting", inKg: true })).toBe(2.5);
    expect(getFineStep({ sport: "powerlifting", inKg: false })).toBe(5);
    const inLb = rootReducer(state, updateMeet({ inKg: false }));
    expect(getFineStep(inLb.meet)).toBe(2.5);
  });
});

describe("attempts before a lifter", () => {
  it("counts the attempts in the lifting order before theirs", () => {
    const state = makeState();
    expect(getAttemptsBefore(state, 0)).toBe(0);
    expect(getAttemptsBefore(state, 1)).toBe(1);
    expect(getAttemptsBefore(state, 2)).toBe(2);
  });

  it("is unknown for a lifter who hasn't declared their next attempt", () => {
    const state = rootReducer(makeState(), markLift(0, "M", 1, true));
    // Lifter 0's second attempt isn't declared, so they aren't in the order.
    expect(getAttemptsBefore(state, 0)).toBeNull();
    expect(getAttemptsBefore(state, 2)).toBe(1);
  });
});
