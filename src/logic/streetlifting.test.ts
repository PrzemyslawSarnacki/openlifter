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

// Tests for streetlifting support: bodyweight attempts, totals, placing,
// lifting order, and migration of state saved before streetlifting existed.

import { Entry, LiftStatus } from "../types/dataTypes";
import { MeetState } from "../types/stateTypes";
import meetReducer from "../reducers/meetReducer";
import { setSport, setMeetName, setMeetEvents } from "../actions/meetSetupActions";
import liftingReducer from "../reducers/liftingReducer";
import {
  getFinalEventTotalKg,
  getFinalTotalKg,
  getProjectedTotalKg,
  hasEventTotal,
  hasFinalTotal,
  newDefaultEntry,
} from "./entry";
import {
  BODYWEIGHT_ATTEMPT_KG,
  toStoredAttemptKg,
  attemptKg,
  getDefaultEvent,
  getLiftsInEvent,
  getMeetEvents,
  getMeetLifts,
} from "./sport";
import { getFinalResults } from "./divisionPlace";
import { getLiftingOrder } from "./liftingOrder";
import { migrateState } from "./migrate";
import { getPoints } from "./coefficients/coefficients";
import { delocalizeEvent, localizeEvent } from "./strings";

const BW = BODYWEIGHT_ATTEMPT_KG;

const streetMeet = (): MeetState =>
  meetReducer(meetReducer(undefined, setMeetName("Street Meet")), setSport("streetlifting"));

type Attempts = { kg: Array<number>; status: Array<LiftStatus> };
const att = (kg: Array<number>, status: Array<LiftStatus>): Attempts => ({
  kg: [...kg, 0, 0, 0, 0, 0].slice(0, 5),
  status: [...status, 0, 0, 0, 0, 0].slice(0, 5) as Array<LiftStatus>,
});

const lifter = (
  id: number,
  name: string,
  bodyweightKg: number,
  m: Attempts,
  p: Attempts,
  d: Attempts,
  s: Attempts,
): Entry => ({
  ...newDefaultEntry(id),
  name,
  bodyweightKg,
  events: ["MPIS"],
  equipment: "Bare",
  muscleupKg: m.kg,
  muscleupStatus: m.status,
  pullupKg: p.kg,
  pullupStatus: p.status,
  dipsKg: d.kg,
  dipsStatus: d.status,
  squatKg: s.kg,
  squatStatus: s.status,
});

describe("bodyweight attempts", () => {
  it("stores 0kg as a declared attempt only for belt lifts", () => {
    expect(toStoredAttemptKg("M", 0)).toEqual(BW);
    expect(toStoredAttemptKg("P", 0)).toEqual(BW);
    expect(toStoredAttemptKg("I", 0)).toEqual(BW);
    expect(toStoredAttemptKg("S", 0)).toEqual(0);
    expect(toStoredAttemptKg("M", 12.5)).toEqual(12.5);
    expect(attemptKg(BW)).toEqual(0);
  });

  it("counts a successful bodyweight lift towards the total", () => {
    const meet = streetMeet();
    const entry = lifter(
      0,
      "Anna Nowak",
      57,
      att([BW, 2.5, 5], [1, 1, -1]),
      att([20, 22.5, 25], [1, 1, 1]),
      att([30, 32.5, 35], [1, -1, 1]),
      att([100, 105, 110], [1, 1, -1]),
    );
    expect(getFinalEventTotalKg(meet, entry, "MPIS")).toEqual(2.5 + 25 + 35 + 105);
    expect(getFinalTotalKg(meet, entry)).toEqual(2.5 + 25 + 35 + 105);
    expect(hasEventTotal(entry, "MPIS")).toBe(true);
  });

  it("gives a total of 0kg, but still a total, for bodyweight-only lifts", () => {
    const meet = streetMeet();
    const entry = {
      ...newDefaultEntry(0),
      events: ["M" as const],
      muscleupKg: [BW, 0, 0, 0, 0],
      muscleupStatus: [1, 0, 0, 0, 0] as Array<LiftStatus>,
    };
    expect(getFinalEventTotalKg(meet, entry, "M")).toEqual(0);
    expect(hasEventTotal(entry, "M")).toBe(true);
    expect(hasFinalTotal(entry)).toBe(true);
  });

  it("bombs out when every attempt of a lift fails", () => {
    const meet = streetMeet();
    const entry = lifter(
      0,
      "Jan Kowalski",
      80,
      att([BW, BW, BW], [-1, -1, -1]),
      att([20], [1]),
      att([30], [1]),
      att([100], [1]),
    );
    expect(getFinalEventTotalKg(meet, entry, "MPIS")).toEqual(0);
    expect(hasEventTotal(entry, "MPIS")).toBe(false);
    expect(hasFinalTotal(entry)).toBe(false);
    expect(getProjectedTotalKg(meet, entry)).toEqual(0);
  });
});

describe("streetlifting events", () => {
  it("lists lifts in lifting order", () => {
    expect(getLiftsInEvent("MPIS")).toEqual(["M", "P", "I", "S"]);
  });

  it("localizes Dips as D, and delocalizes by sport", () => {
    expect(localizeEvent("MPIS", "en")).toEqual("MPDS");
    expect(localizeEvent("PI", "en")).toEqual("PD");
    expect(delocalizeEvent("D", "en", "streetlifting")).toEqual("I");
    expect(delocalizeEvent("D", "en", "powerlifting")).toEqual("D");
    expect(delocalizeEvent("D", "en")).toEqual("D");
    expect(() => delocalizeEvent("SBD", "en", "streetlifting")).toThrow();
  });
});

describe("meet events", () => {
  it("default to MPDS for a new streetlifting meet", () => {
    const meet = streetMeet();
    expect(getMeetEvents(meet)).toEqual(["MPIS"]);
    expect(getDefaultEvent(meet)).toEqual("MPIS");
    expect(getMeetLifts(meet)).toEqual(["M", "P", "I", "S"]);
  });

  it("limit the lifts to those of the meet's events, in lifting order", () => {
    const pd = meetReducer(streetMeet(), setMeetEvents("streetlifting", ["PI"]));
    expect(getDefaultEvent(pd)).toEqual("PI");
    expect(getMeetLifts(pd)).toEqual(["P", "I"]);

    // Kept in display order, whatever order they were chosen in.
    const several = meetReducer(streetMeet(), setMeetEvents("streetlifting", ["S", "M", "PI"]));
    expect(getMeetEvents(several)).toEqual(["PI", "M", "S"]);
    expect(getMeetLifts(several)).toEqual(["M", "P", "I", "S"]);
  });

  it("still show the lifts of lifters registered in another event", () => {
    const pd = meetReducer(streetMeet(), setMeetEvents("streetlifting", ["PI"]));
    expect(getMeetLifts(pd, [{ events: ["MPIS"] }])).toEqual(["M", "P", "I", "S"]);
  });

  it("leave powerlifting meets showing every lift", () => {
    const meet = meetReducer(undefined, setMeetName("Power Meet"));
    expect(getMeetEvents(meet)).toEqual(["SBD", "BD", "SB", "SD", "S", "B", "D"]);
    expect(getMeetLifts(meet, [{ events: ["B"] }])).toEqual(["S", "B", "D"]);
  });

  it("move the lifting page off a lift the meet no longer holds", () => {
    const lifting = liftingReducer(undefined, setSport("streetlifting"));
    expect(lifting.lift).toEqual("M");
    expect(liftingReducer(lifting, setMeetEvents("streetlifting", ["PI"])).lift).toEqual("P");
    expect(liftingReducer(lifting, setMeetEvents("streetlifting", ["MPIS", "PI"]))).toBe(lifting);
  });
});

describe("streetlifting placing", () => {
  it("places by total, then by bodyweight", () => {
    const meet = streetMeet();
    const a = lifter(0, "A", 80, att([10], [1]), att([40], [1]), att([60], [1]), att([150], [1]));
    const b = lifter(1, "B", 79, att([10], [1]), att([40], [1]), att([60], [1]), att([150], [1]));
    const c = lifter(2, "C", 70, att([15], [1]), att([40], [1]), att([60], [1]), att([150], [1]));
    const results = getFinalResults([a, b, c], meet);
    // 70kg is its own class; B and A are both in the 80kg class.
    const class80 = results.find((r) => r.category.weightClassStr === "80");
    expect(class80?.orderedEntries.map((e) => e.name)).toEqual(["B", "A"]);
  });

  it("breaks a tie in total and bodyweight by who reached it first", () => {
    const meet = streetMeet();
    // Same total and bodyweight: A made the total on squat attempt 2, B on attempt 3.
    const a = lifter(0, "A", 80, att([10], [1]), att([40], [1]), att([60], [1]), att([140, 150, 155], [1, 1, -1]));
    const b = lifter(1, "B", 80, att([10], [1]), att([40], [1]), att([60], [1]), att([140, 145, 150], [1, 1, 1]));
    const results = getFinalResults([b, a], meet);
    expect(results[0].orderedEntries.map((e) => e.name)).toEqual(["A", "B"]);
  });

  it("scores RIS only for the full event", () => {
    const meet = streetMeet();
    const entry = { ...newDefaultEntry(0), sex: "M" as const, bodyweightKg: 65.8 };
    // Julien Capdeville at Ace Cup 2025: 443.25kg at 65.8kg, RIS 108.5 (2024 edition).
    expect(getPoints("RIS 2024", entry, "MPIS", 443.25, true)).toEqual(108.5);
    expect(getPoints("RIS 2024", entry, "PI", 200, true)).toEqual(0);
    expect(meet.formula).toEqual("RIS 2026");
  });
});

describe("lifting order with bodyweight attempts", () => {
  it("treats a bodyweight attempt as declared, lifting before added weight", () => {
    const a = lifter(0, "Heavy", 80, att([5], []), att([], []), att([], []), att([], []));
    const b = lifter(1, "Bodyweight", 80, att([BW], []), att([], []), att([], []), att([], []));
    const c = lifter(2, "Undeclared", 80, att([], []), att([], []), att([], []), att([], []));
    const order = getLiftingOrder([a, b, c], {
      day: 1,
      platform: 1,
      flight: "A",
      lift: "M",
      overrideAttempt: null,
      overrideEntryId: null,
      columnDivisionWidthPx: 0,
      declarationClocks: [],
      judgmentHistory: [],
      refereeInput: "off",
      refereeLights: null,
    });
    expect(order.orderedEntries.map((e) => e.name)).toEqual(["Bodyweight", "Heavy", "Undeclared"]);
    expect(order.currentEntryId).toEqual(1);
    expect(order.nextEntryId).toEqual(0);
  });
});

describe("migrateState", () => {
  it("fills in streetlifting fields missing from older saved state", () => {
    const meet: any = { ...meetReducer(undefined, setMeetName("Old Meet")) };
    delete meet.sport;
    delete meet.muscleupBeltWeightKg;
    delete meet.pullupBeltWeightKg;
    delete meet.dipsBeltWeightKg;

    const entry: any = { ...newDefaultEntry(0), name: "Old Lifter" };
    for (const field of ["muscleupKg", "pullupKg", "dipsKg", "muscleupStatus", "pullupStatus", "dipsStatus"]) {
      delete entry[field];
    }

    const migrated = migrateState({ meet, registration: { nextEntryId: 1, entries: [entry], lookup: { 0: 0 } } });
    expect(migrated.meet?.sport).toEqual("powerlifting");
    expect(migrated.meet?.meetEvents).toEqual([]);
    expect(migrated.meet?.dipsBeltWeightKg).toEqual(0);
    expect(migrated.meet?.name).toEqual("Old Meet");
    const e = migrated.registration?.entries[0];
    expect(e?.muscleupKg).toEqual([0, 0, 0, 0, 0]);
    expect(e?.dipsStatus).toEqual([0, 0, 0, 0, 0]);
    expect(e?.name).toEqual("Old Lifter");
    expect(hasFinalTotal(e as Entry)).toBe(false);
  });

  it("leaves current state unchanged", () => {
    const meet = streetMeet();
    const entry = newDefaultEntry(0);
    const migrated = migrateState({ meet, registration: { nextEntryId: 1, entries: [entry], lookup: { 0: 0 } } });
    expect(migrated.meet).toEqual(meet);
    expect(migrated.registration?.entries[0]).toBe(entry);
  });
});
