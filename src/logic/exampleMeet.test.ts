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

import { enterAttempt, markLift, setLiftingGroup } from "../actions/liftingActions";
import rootReducer from "../reducers/rootReducer";
import { getWeightClassStr } from "../reducers/meetReducer";
import { Entry, Flight, Sport } from "../types/dataTypes";
import { GlobalState } from "../types/stateTypes";
import { liftToAttemptFieldName, getFinalEventTotalKg } from "./entry";
import { buildExampleMeet, getExampleChoices, makeLomzaExample } from "./exampleMeet";
import { getLiftingOrder } from "./liftingOrder";
import { migrateState } from "./migrate";
import { attemptKg, getLiftsInEvent, getLiftsOfEvents, isBodyweightAttempt } from "./sport";
import { kg2lbs } from "./units";

// Runs a whole meet the way the scoring table would: every flight, lift and
// attempt, each lifter making their lift and going up one step.
const runMeet = (start: GlobalState): GlobalState => {
  let state = start;
  const lifts = getLiftsOfEvents(state.meet.sport, state.meet.meetEvents);
  const flights = Array.from(new Set(state.registration.entries.map((e) => e.flight))).sort() as Array<Flight>;
  const stepKg = state.meet.inKg ? 2.5 : 2.5 / 1.1;
  for (const flight of flights) {
    for (const lift of lifts) {
      state = rootReducer(state, setLiftingGroup(1, 1, flight, lift));
      for (let guard = 0; guard < 200; guard++) {
        const inFlight = state.registration.entries.filter((e) => e.flight === flight);
        const order = getLiftingOrder(inFlight, state.lifting);
        if (order.currentEntryId === null) break;
        const id = order.currentEntryId;
        const attempt = order.attemptOneIndexed;
        state = rootReducer(state, markLift(id, lift, attempt, true));
        if (attempt < 3) {
          const entry = state.registration.entries[state.registration.lookup[id]];
          const kg = attemptKg(entry[liftToAttemptFieldName(lift)][attempt - 1]);
          state = rootReducer(state, enterAttempt(id, lift, attempt + 1, kg + stepKg));
        }
      }
    }
  }
  return state;
};

const ALL_EXAMPLES = (["streetlifting", "powerlifting"] as Array<Sport>).flatMap((sport) =>
  getExampleChoices(sport).flatMap((choice) => [true, false].map((inKg) => ({ sport, events: choice.events, inKg }))),
);

describe("example meets", () => {
  it("offer every event of both sports, and a mixed meet for each", () => {
    expect(getExampleChoices("powerlifting")).toHaveLength(8);
    expect(getExampleChoices("streetlifting")).toHaveLength(16);
  });

  it.each(ALL_EXAMPLES.map((o) => [`${o.sport} ${o.events.join("+")} ${o.inKg ? "kg" : "lb"}`, o]))(
    "%s is ready to lift and runs to the end",
    (_, options) => {
      const start: GlobalState = migrateState(JSON.parse(JSON.stringify(buildExampleMeet(options, "en"))));
      expect(start.meet.inKg).toEqual(options.inKg);

      // Openers on the plate steps, only for the lifts of each lifter's event.
      const step = options.sport === "streetlifting" ? (options.inKg ? 1.25 : 2.5) : options.inKg ? 2.5 : 5;
      start.registration.entries.forEach((e: Entry, index: number) => {
        expect(start.registration.lookup[e.id]).toEqual(index);
        const lifts = getLiftsInEvent(e.events[0]);
        for (const lift of ["S", "B", "D", "M", "P", "I"] as const) {
          const opener = e[liftToAttemptFieldName(lift)][0];
          if (!lifts.includes(lift)) {
            expect(opener).toEqual(0);
          } else if (!isBodyweightAttempt(opener)) {
            const shown = options.inKg ? opener : kg2lbs(opener);
            expect(Math.abs(shown / step - Math.round(shown / step))).toBeLessThan(1e-6);
            expect(opener).toBeGreaterThan(0);
          }
        }
      });

      // The first lift of flight A has someone on the platform.
      const flightA = start.registration.entries.filter((e: Entry) => e.flight === "A");
      expect(getLiftingOrder(flightA, start.lifting).currentEntryId).not.toBeNull();

      // After every attempt, everyone has a total in their event.
      const end = runMeet(start);
      end.registration.entries.forEach((e) => {
        expect(getFinalEventTotalKg(end.meet, e, e.events[0])).toBeGreaterThan(0);
        for (const lift of getLiftsInEvent(e.events[0])) {
          expect(e[`${liftToAttemptFieldName(lift).replace("Kg", "")}Status` as "squatStatus"].slice(0, 3)).toEqual([
            1, 1, 1,
          ]);
        }
      });
    },
  );

  it("sets up Łomża Street Power with its own classes", () => {
    const state = makeLomzaExample("en");
    expect(state.meet.name).toEqual("Łomża Street Power (example)");
    expect(state.meet.declarationTimerSeconds).toEqual(180);
    const classes = state.registration.entries
      .filter((e) => e.sex === "M")
      .map((e) => getWeightClassStr(state.meet.weightClassesKgMen, e.bodyweightKg));
    expect(new Set(classes)).toEqual(new Set(["75", "85", "85+"]));
  });
});
