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
// along with this program.  If not, see <http://www.gnu.org/licenses/>.

// An example streetlifting meet to try OpenLifter with, set up like a local
// Polish competition. Every lifter is made up: the surnames mean "example",
// "test", "sample" and the like in Polish.

import rootReducer from "../reducers/rootReducer";
import { Entry, Flight, Language, Sex } from "../types/dataTypes";
import { GlobalState } from "../types/stateTypes";
import { localDateToIso8601 } from "./date";
import { newDefaultEntry } from "./entry";
import { BODYWEIGHT_ATTEMPT_KG, getSportDefaults } from "./sport";

const BW = BODYWEIGHT_ATTEMPT_KG;

// Name, sex, birth year, bodyweight, flight, division, then the openers for
// muscle-up, pull-up, dips and squat (added weight in kg; BW is bodyweight only).
type Row = [string, Sex, number, number, Flight, string, number, number, number, number];

const LIFTERS: ReadonlyArray<Row> = [
  ["Anna Przykładowa", "F", 1998, 58.4, "A", "Open", BW, 12.5, 20, 85],
  ["Ewa Testowa", "F", 2001, 61.9, "A", "Open", BW, 15, 25, 95],
  ["Katarzyna Wzorcowa", "F", 1995, 67.2, "A", "Open", 2.5, 17.5, 30, 105],
  ["Ola Próbna", "F", 2007, 55.1, "A", "Junior", BW, 7.5, 12.5, 70],
  ["Jan Przykładowy", "M", 1997, 73.8, "A", "Open", 15, 40, 55, 160],
  ["Piotr Testowy", "M", 2000, 74.6, "A", "Open", 12.5, 37.5, 50, 150],
  ["Bartek Ćwiczebny", "M", 2006, 71.3, "A", "Junior", 5, 25, 37.5, 130],
  ["Kamil Wzorcowy", "M", 1994, 84.1, "B", "Open", 20, 47.5, 65, 180],
  ["Marek Próbny", "M", 1999, 82.7, "B", "Open", 17.5, 45, 60, 175],
  ["Tomasz Fikcyjny", "M", 1992, 79.9, "B", "Open", 12.5, 42.5, 57.5, 170],
  ["Michał Demowy", "M", 2006, 77.5, "B", "Junior", 7.5, 32.5, 45, 145],
  ["Adam Pokazowy", "M", 1996, 91.2, "B", "Open", 22.5, 52.5, 72.5, 200],
  ["Paweł Szablonowy", "M", 1990, 97.8, "B", "Open", 17.5, 50, 70, 210],
  ["Krzysztof Roboczy", "M", 2003, 88.6, "B", "Open", 10, 40, 60, 185],
];

const makeEntry = (row: Row, index: number): Entry => {
  const [name, sex, year, bodyweightKg, flight, division, m, p, i, s] = row;
  const entry = newDefaultEntry(index + 1);
  const opener = (kg: number) => [kg, 0, 0, 0, 0];
  return {
    ...entry,
    name,
    sex,
    birthDate: `${year}-05-01`,
    bodyweightKg,
    flight,
    divisions: [division],
    events: ["MPIS"],
    equipment: "Bare",
    country: "Poland",
    paid: true,
    lot: index + 1,
    muscleupKg: opener(m),
    pullupKg: opener(p),
    dipsKg: opener(i),
    squatKg: opener(s),
  };
};

export const makeExampleMeet = (language: Language): GlobalState => {
  const blank: GlobalState = rootReducer(undefined, { type: "@@openlifter/example" } as never);
  const entries = LIFTERS.map(makeEntry);
  const lookup: { [id: number]: number } = {};
  entries.forEach((e, index) => (lookup[e.id] = index));

  return {
    ...blank,
    language,
    meet: {
      ...blank.meet,
      ...getSportDefaults("streetlifting"),
      name: "Łomża Street Power (example)",
      country: "Poland",
      city: "Łomża",
      date: localDateToIso8601(new Date()),
      divisions: ["Open", "Junior"],
      // Up to 75, up to 85 and over 85 for men; up to 63 and over 63 for women.
      weightClassesKgMen: [75, 85],
      weightClassesKgWomen: [63],
      formula: "RIS 2026",
      // Three minutes to declare, as at FinalRep meets; 2.5 kg more if nobody does.
      declarationTimerSeconds: 180,
      declarationIncreaseKg: 2.5,
    },
    registration: { nextEntryId: entries.length + 1, entries, lookup },
    lifting: { ...blank.lifting, day: 1, platform: 1, flight: "A", lift: "M" },
  };
};
