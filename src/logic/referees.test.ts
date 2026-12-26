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
import { markLift, refereeDecision } from "../actions/liftingActions";
import { getVerdict } from "./referees";
import { newDefaultEntry } from "./entry";

import { GlobalState } from "../types/stateTypes";

const initial = (): GlobalState => rootReducer(undefined, { type: "@@INIT" } as any);

describe("referee lights", () => {
  it("collects decisions for one attempt and starts over for another", () => {
    let state = rootReducer(initial(), refereeDecision(0, "good", "1-S-1"));
    state = rootReducer(state, refereeDecision(2, "bad", "1-S-1"));
    expect(state.lifting.refereeLights).toEqual({ attemptKey: "1-S-1", decisions: ["good", null, "bad"] });
    expect(getVerdict(state.lifting.refereeLights, "1-S-1").complete).toBe(false);

    state = rootReducer(state, refereeDecision(1, "good", "1-S-1"));
    expect(getVerdict(state.lifting.refereeLights, "1-S-1")).toEqual({ complete: true, good: true, goodCount: 2 });

    // A decision for another attempt doesn't mix with these.
    state = rootReducer(state, refereeDecision(1, "bad", "2-S-1"));
    expect(state.lifting.refereeLights).toEqual({ attemptKey: "2-S-1", decisions: [null, "bad", null] });
    expect(getVerdict(state.lifting.refereeLights, "1-S-1").complete).toBe(false);
  });

  it("goes dark once the lift is recorded", () => {
    const base = initial();
    const withLifter = {
      ...base,
      registration: {
        nextEntryId: 2,
        entries: [{ ...newDefaultEntry(1), squatKg: [100, 0, 0, 0, 0] }],
        lookup: { 1: 0 },
      },
    };
    let state = rootReducer(withLifter, refereeDecision(0, "good", "1-S-1"));
    state = rootReducer(state, markLift(1, "S", 1, true));
    expect(state.lifting.refereeLights).toBeNull();
  });

  it("decides by majority", () => {
    const lights = { attemptKey: "k", decisions: ["bad", "good", "bad"] as const };
    expect(getVerdict({ ...lights, decisions: [...lights.decisions] }, "k")).toEqual({
      complete: true,
      good: false,
      goodCount: 1,
    });
  });
});
