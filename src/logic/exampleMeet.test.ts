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

import { migrateState } from "./migrate";
import { makeExampleMeet } from "./exampleMeet";
import { getWeightClassStr } from "../reducers/meetReducer";
import { getLiftingOrder } from "./liftingOrder";
import { GlobalState } from "../types/stateTypes";

describe("makeExampleMeet", () => {
  const state = makeExampleMeet("en");

  it("is a streetlifting meet with a 3-minute declaration clock", () => {
    expect(state.meet.sport).toEqual("streetlifting");
    expect(state.meet.meetEvents).toEqual(["MPIS"]);
    expect(state.meet.declarationTimerSeconds).toEqual(180);
  });

  it("has a lookup for every lifter and openers ready", () => {
    state.registration.entries.forEach((e, index) => {
      expect(state.registration.lookup[e.id]).toEqual(index);
      expect(e.pullupKg[0]).toBeGreaterThan(0);
    });
    expect(state.registration.nextEntryId).toBeGreaterThan(Math.max(...state.registration.entries.map((e) => e.id)));
  });

  it("puts lifters in the classes up to 75, up to 85 and over 85", () => {
    const classes = state.registration.entries
      .filter((e) => e.sex === "M")
      .map((e) => getWeightClassStr(state.meet.weightClassesKgMen, e.bodyweightKg));
    expect(new Set(classes)).toEqual(new Set(["75", "85", "85+"]));
  });

  it("is ready to lift and survives loading as a saved file", () => {
    const loaded: GlobalState = migrateState(JSON.parse(JSON.stringify(state)));
    expect(loaded.meet.name).toEqual(state.meet.name);
    const flightA = loaded.registration.entries.filter((e) => e.flight === loaded.lifting.flight);
    const order = getLiftingOrder(flightA, loaded.lifting);
    expect(order.currentEntryId).not.toBeNull();
  });
});
