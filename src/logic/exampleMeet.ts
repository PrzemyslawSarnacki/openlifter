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

// Example meets to try OpenLifter with: one for every event of both sports,
// in kilograms or pounds, each registered, weighed in and ready to lift.
//
// Every lifter is made up: the surnames mean "example", "test", "sample"
// and the like in Polish.

import { setInKg } from "../actions/meetSetupActions";
import rootReducer from "../reducers/rootReducer";
import { Entry, Equipment, Event, Flight, Language, Lift, Sex, Sport } from "../types/dataTypes";
import { GlobalState, MeetState } from "../types/stateTypes";
import { localDateToIso8601 } from "./date";
import { liftToAttemptFieldName, newDefaultEntry } from "./entry";
import {
  BODYWEIGHT_ATTEMPT_KG,
  getDefaultEquipment,
  getEventsForSport,
  getFullEventForSport,
  getLiftsInEvent,
  getLiftsOfEvents,
  getSportDefaults,
} from "./sport";
import { getString, localizeEvent, localizeSport } from "./strings";
import { lbs2kg } from "./units";

// What an example meet holds.
export type ExampleOptions = {
  sport: Sport;
  events: ReadonlyArray<Event>; // More than one makes a meet where lifters choose an event.
  inKg: boolean;
};

// Several events at once, as meets often hold them.
export const MIXED_EVENTS: { readonly [S in Sport]: ReadonlyArray<Event> } = {
  powerlifting: ["SBD", "B", "D"],
  streetlifting: ["MPIS", "PI", "M"],
};

// Name, sex, birth year, bodyweight, flight, division, strength (1 is typical).
type Lifter = [string, Sex, number, number, Flight, string, number];

const LIFTERS: ReadonlyArray<Lifter> = [
  ["Anna Przykładowa", "F", 1998, 58.4, "A", "Open", 1.0],
  ["Ewa Testowa", "F", 2001, 61.9, "A", "Open", 1.1],
  ["Katarzyna Wzorcowa", "F", 1995, 67.2, "A", "Open", 1.15],
  ["Ola Próbna", "F", 2007, 55.1, "A", "Junior", 0.8],
  ["Jan Przykładowy", "M", 1997, 73.8, "A", "Open", 1.1],
  ["Piotr Testowy", "M", 2000, 74.6, "A", "Open", 1.0],
  ["Bartek Ćwiczebny", "M", 2006, 71.3, "A", "Junior", 0.8],
  ["Kamil Wzorcowy", "M", 1994, 84.1, "B", "Open", 1.15],
  ["Marek Próbny", "M", 1999, 82.7, "B", "Open", 1.05],
  ["Tomasz Fikcyjny", "M", 1992, 79.9, "B", "Open", 1.0],
  ["Michał Demowy", "M", 2006, 77.5, "B", "Junior", 0.85],
  ["Adam Pokazowy", "M", 1996, 91.2, "B", "Open", 1.1],
  ["Paweł Szablonowy", "M", 1990, 97.8, "B", "Open", 1.0],
  ["Krzysztof Roboczy", "M", 2003, 88.6, "B", "Open", 0.95],
];

// A typical opener as a share of bodyweight, for men and for women. On the
// streetlifting lifts but squat, this is the weight added to the lifter.
const OPENER_RATIO: { readonly [L in Lift]: [number, number] } = {
  S: [1.9, 1.5],
  B: [1.25, 0.75],
  D: [2.3, 1.9],
  M: [0.17, 0.02],
  P: [0.5, 0.22],
  I: [0.72, 0.38],
};
// Streetlifting squats are lighter than powerlifting ones: no suits, no wraps.
const STREET_SQUAT_RATIO: [number, number] = [2.0, 1.5];

// The openers' steps: plates on a bar or a belt, in kg or lb.
const roundOpener = (sport: Sport, inKg: boolean, kg: number): number => {
  const step = sport === "streetlifting" ? (inKg ? 1.25 : 2.5) : inKg ? 2.5 : 5;
  const value = inKg ? kg : kg * 2.20462262;
  const rounded = Math.round(value / step) * step;
  return inKg ? rounded : lbs2kg(rounded);
};

const opener = (sport: Sport, inKg: boolean, lifter: Lifter, lift: Lift): number => {
  const [, sex, , bodyweightKg, , , strength] = lifter;
  const ratios = sport === "streetlifting" && lift === "S" ? STREET_SQUAT_RATIO : OPENER_RATIO[lift];
  const kg = roundOpener(sport, inKg, bodyweightKg * ratios[sex === "F" ? 1 : 0] * strength);
  // A streetlifter who adds nothing lifts their bodyweight alone.
  if (kg <= 0) return sport === "streetlifting" ? BODYWEIGHT_ATTEMPT_KG : roundOpener(sport, inKg, 20);
  return kg;
};

const POWERLIFTING_EQUIPMENT: ReadonlyArray<Equipment> = ["Sleeves", "Wraps", "Sleeves", "Single-ply"];

const makeEntry = (options: ExampleOptions, lifter: Lifter, index: number): Entry => {
  const [name, sex, year, bodyweightKg, flight, division] = lifter;
  const { sport, events, inKg } = options;
  const event = events[index % events.length];
  const entry: Entry = {
    ...newDefaultEntry(index + 1),
    name,
    sex,
    birthDate: `${year}-05-01`,
    bodyweightKg,
    flight,
    divisions: [division],
    events: [event],
    equipment:
      sport === "powerlifting"
        ? POWERLIFTING_EQUIPMENT[index % POWERLIFTING_EQUIPMENT.length]
        : getDefaultEquipment(sport),
    country: "Poland",
    paid: true,
    lot: index + 1,
    squatRackInfo: sport === "powerlifting" ? String(8 + (index % 6)) : "",
    benchRackInfo: sport === "powerlifting" ? `${4 + (index % 4)}/${3 + (index % 3)}` : "",
  };
  for (const lift of getLiftsInEvent(event)) {
    const field = liftToAttemptFieldName(lift);
    entry[field] = [opener(sport, inKg, lifter, lift), 0, 0, 0, 0];
  }
  return entry;
};

// The weight classes an example uses.
const exampleClasses = (sport: Sport): Partial<MeetState> =>
  sport === "powerlifting"
    ? {
        weightClassesKgMen: [59, 66, 74, 83, 93, 105, 120],
        weightClassesKgWomen: [47, 52, 57, 63, 69, 76, 84],
      }
    : {};

export const buildExampleMeet = (
  options: ExampleOptions,
  language: Language,
  meetChanges: Partial<MeetState> = {},
): GlobalState => {
  const { sport, events, inKg } = options;
  let blank: GlobalState = rootReducer(undefined, { type: "@@openlifter/example" } as never);
  // Changing units also loads that unit's plates and bars.
  if (!inKg) blank = rootReducer(blank, setInKg(false));

  const entries = LIFTERS.map((lifter, index) => makeEntry(options, lifter, index));
  const lookup: { [id: number]: number } = {};
  entries.forEach((e, index) => (lookup[e.id] = index));

  return {
    ...blank,
    language,
    meet: {
      ...blank.meet,
      ...getSportDefaults(sport),
      ...exampleClasses(sport),
      name: getString("examples.meet-name", language)
        .replace("{sport}", localizeSport(sport, language))
        .replace("{events}", events.map((e) => localizeEvent(e, language)).join(" + ")),
      date: localDateToIso8601(new Date()),
      divisions: ["Open", "Junior"],
      meetEvents: [...events],
      // Time to declare the next attempt: 3 minutes in streetlifting, as at
      // FinalRep meets; 1 minute in powerlifting. 2.5 kg more if nobody does.
      declarationTimerSeconds: sport === "streetlifting" ? 180 : 60,
      declarationIncreaseKg: inKg ? 2.5 : lbs2kg(5),
      ...meetChanges,
    },
    registration: { nextEntryId: entries.length + 1, entries, lookup },
    lifting: {
      ...blank.lifting,
      day: 1,
      platform: 1,
      flight: "A",
      lift: getLiftsOfEvents(sport, events)[0],
    },
  };
};

// The examples to choose from, with a stable id for each.
export type ExampleChoice = { id: string; sport: Sport; events: ReadonlyArray<Event> };

export const LOMZA_EXAMPLE_ID = "lomza";

export const getExampleChoices = (sport: Sport): Array<ExampleChoice> => [
  ...getEventsForSport(sport).map((event) => ({ id: `${sport}-${event}`, sport, events: [event] })),
  { id: `${sport}-mixed`, sport, events: MIXED_EVENTS[sport] },
];

// A local streetlifting meet, the way a Polish competition might run one.
export const makeLomzaExample = (language: Language, inKg = true): GlobalState =>
  buildExampleMeet({ sport: "streetlifting", events: [getFullEventForSport("streetlifting")], inKg }, language, {
    name: "Łomża Street Power (example)",
    country: "Poland",
    city: "Łomża",
    // Up to 75, up to 85 and over 85 for men; up to 63 and over 63 for women.
    weightClassesKgMen: [75, 85],
    weightClassesKgWomen: [63],
  });
