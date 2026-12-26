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
import { newDefaultEntry } from "./entry";
import { getRecordAttempts, parseRecordsCsv, RECORDS_CSV_EXAMPLE } from "./records";

import { Entry, MeetRecord } from "../types/dataTypes";
import { MeetState } from "../types/stateTypes";

const streetMeet = (records: Array<MeetRecord>): MeetState => {
  let state = rootReducer(undefined, { type: "@@INIT" } as any);
  state = rootReducer(state, setSport("streetlifting"));
  state = rootReducer(state, updateMeet({ weightClassesKgMen: [75, 85], records }));
  return state.meet;
};

describe("records", () => {
  it("reads a records file, with dips written as D", () => {
    const records = parseRecordsCsv(RECORDS_CSV_EXAMPLE, "streetlifting");
    expect(records).toEqual([
      { sex: "M", weightClass: "75", division: "Open", lift: "M", event: "", kg: 42.5, holder: "Jan Kowalski" },
      { sex: "M", weightClass: "75", division: "Open", lift: "total", event: "MPIS", kg: 310, holder: "Jan Kowalski" },
      { sex: "F", weightClass: "57", division: "", lift: "P", event: "", kg: 30, holder: "Anna Nowak" },
    ]);
    expect(parseRecordsCsv("Sex,Lift,Kg\nM,Dips,20", "streetlifting")).toEqual([
      { sex: "M", weightClass: "", division: "", lift: "I", event: "", kg: 20, holder: "" },
    ]);
  });

  it("names the row it can't read", () => {
    expect(parseRecordsCsv("Sex,Lift,Kg\nM,M,40\nM,Snatch,50", "streetlifting")).toEqual(
      'Row 3: unknown lift "Snatch".',
    );
    expect(parseRecordsCsv("Sex,Lift\nM,M", "streetlifting")).toEqual("Missing the Kg column.");
  });

  it("spots an attempt over the lifter's record", () => {
    const records = parseRecordsCsv(RECORDS_CSV_EXAMPLE, "streetlifting") as Array<MeetRecord>;
    const meet = streetMeet(records);
    const lifter: Entry = {
      ...newDefaultEntry(0),
      sex: "M",
      bodyweightKg: 74,
      divisions: ["Open"],
      events: ["MPIS"],
      muscleupKg: [40, 45, 0, 0, 0],
    };
    expect(getRecordAttempts(meet, lifter, "M", 1)).toEqual([]);
    expect(getRecordAttempts(meet, lifter, "M", 2).map((r) => [r.kind, r.record.kg])).toEqual([["lift", 42.5]]);

    // A heavier lifter is in another class, where no record is set.
    expect(getRecordAttempts(meet, { ...lifter, bodyweightKg: 80 }, "M", 2)).toEqual([]);
  });

  it("spots a total record on the last lift", () => {
    const records = parseRecordsCsv(RECORDS_CSV_EXAMPLE, "streetlifting") as Array<MeetRecord>;
    const meet = streetMeet(records);
    const good = [1, 0, 0, 0, 0] as Entry["muscleupStatus"];
    const lifter: Entry = {
      ...newDefaultEntry(0),
      sex: "M",
      bodyweightKg: 74,
      divisions: ["Open"],
      events: ["MPIS"],
      muscleupKg: [40, 0, 0, 0, 0],
      muscleupStatus: good,
      pullupKg: [80, 0, 0, 0, 0],
      pullupStatus: good,
      dipsKg: [90, 0, 0, 0, 0],
      dipsStatus: good,
      squatKg: [101, 0, 0, 0, 0],
    };
    // 40 + 80 + 90 + 101 = 311, over the 310 total record.
    expect(getRecordAttempts(meet, lifter, "S", 1).map((r) => r.kind)).toEqual(["total"]);
    expect(getRecordAttempts(meet, { ...lifter, squatKg: [100, 0, 0, 0, 0] }, "S", 1)).toEqual([]);
  });
});
