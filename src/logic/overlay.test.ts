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
import { getOverlayInfo, getUpcomingLifters, readPersistedState } from "./overlay";
import { BODYWEIGHT_ATTEMPT_KG } from "./sport";

import { Entry, LiftStatus } from "../types/dataTypes";
import { GlobalState } from "../types/stateTypes";

const pad = (xs: Array<number>): Array<number> => [...xs, 0, 0, 0, 0, 0].slice(0, 5);
const padStatus = (xs: Array<LiftStatus>): Array<LiftStatus> => [...xs, 0, 0, 0, 0, 0].slice(0, 5) as Array<LiftStatus>;

const streetLifter = (id: number, name: string, changes: Partial<Entry>): Entry => ({
  ...newDefaultEntry(id),
  name,
  sex: "M",
  bodyweightKg: 72,
  events: ["MPIS"],
  equipment: "Bare",
  divisions: ["Open"],
  country: "Poland",
  ...changes,
});

const makeState = (entries: Array<Entry>): GlobalState => {
  let state: GlobalState = rootReducer(undefined, { type: "@@INIT" } as any);
  state = rootReducer(state, setSport("streetlifting"));
  state = rootReducer(state, updateMeet({ weightClassesKgMen: [75, 85] }));
  const lookup: { [id: number]: number } = {};
  entries.forEach((e, i) => (lookup[e.id] = i));
  return { ...state, registration: { nextEntryId: entries.length, entries, lookup } };
};

describe("stream overlay", () => {
  // Both made their opener; the second attempts are up, lightest first.
  const anna = streetLifter(0, "Anna Nowak", {
    muscleupKg: pad([BODYWEIGHT_ATTEMPT_KG, 20]),
    muscleupStatus: padStatus([1]),
  });
  const bartek = streetLifter(1, "Bartek Kowalski", {
    muscleupKg: pad([10, 25]),
    muscleupStatus: padStatus([1]),
  });

  it("shows who is up, the lift and the weight", () => {
    const info = getOverlayInfo(makeState([anna, bartek]));
    expect(info).not.toBeNull();
    if (info === null) return;

    expect(info.name).toEqual("Anna Nowak");
    expect(info.details).toEqual("75 kg · MPDS · Open · Poland");
    expect(info.liftLine).toEqual("Muscle-up · Attempt 2");
    expect(info.weight).toEqual("+20 kg");
  });

  it("shows the attempts, with the bodyweight opener as BW", () => {
    const info = getOverlayInfo(makeState([anna, bartek]));
    expect(info?.attempts).toEqual([
      { text: "BW", status: 1, isCurrent: false },
      { text: "+20", status: 0, isCurrent: true },
      { text: "", status: 0, isCurrent: false },
    ]);
  });

  it("shows the running total, place and who is next", () => {
    const info = getOverlayInfo(makeState([anna, bartek]));
    // A bodyweight muscle-up is a made lift worth 0 kg.
    expect(info?.total).toEqual("0 kg");
    expect(info?.place).toEqual(2);
    expect(info?.next).toEqual({ name: "Bartek Kowalski", weight: "+25 kg" });
  });

  it("shows nothing when no one is up", () => {
    expect(getOverlayInfo(makeState([]))).toBeNull();
  });
});

describe("warm-up screen", () => {
  it("lists who is lifting, on deck and in the hole, lightest first", () => {
    const anna = streetLifter(0, "Anna", { muscleupKg: pad([5, 20]), muscleupStatus: padStatus([1]) });
    const bartek = streetLifter(1, "Bartek", { muscleupKg: pad([10, 25]), muscleupStatus: padStatus([1]) });
    const carl = streetLifter(2, "Carl", { muscleupKg: pad([15, 30]), muscleupStatus: padStatus([-1]) });
    const dawid = streetLifter(3, "Dawid", { muscleupKg: pad([15, 35]), muscleupStatus: padStatus([1]) });
    const lifters = getUpcomingLifters(makeState([dawid, carl, bartek, anna]));
    expect(lifters.map((l) => [l.name, l.weight, l.liftLine])).toEqual([
      ["Anna", "+20 kg", "Muscle-up · Attempt 2"],
      ["Bartek", "+25 kg", "Muscle-up · Attempt 2"],
      ["Carl", "+30 kg", "Muscle-up · Attempt 2"],
    ]);
  });

  it("is empty when no one is up", () => {
    expect(getUpcomingLifters(makeState([]))).toEqual([]);
  });
});

describe("readPersistedState", () => {
  it("reads the session that redux-persist saves", () => {
    const raw = JSON.stringify({
      meet: JSON.stringify({ name: "Street Meet" }),
      language: JSON.stringify("pl"),
      _persist: JSON.stringify({ version: -1, rehydrated: true }),
    });
    expect(readPersistedState(raw)).toEqual({ meet: { name: "Street Meet" }, language: "pl" });
  });

  it("ignores anything it can't read", () => {
    expect(readPersistedState(null)).toBeNull();
    expect(readPersistedState("not json")).toBeNull();
    expect(readPersistedState(JSON.stringify({ meet: "{broken" }))).toBeNull();
  });
});
