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

// Everything that differs between the sports OpenLifter supports:
// which lifts are contested, in what order, and how attempts are loaded.

import { Equipment, Event, Formula, Lift, Sport, TranslationId } from "../types/dataTypes";
import { MeetState } from "../types/stateTypes";
import { checkExhausted } from "../types/utils";

// Every lift known to OpenLifter. Lifts that a sport does not contest stay
// empty on each Entry, so sums over ALL_LIFTS are correct for any sport.
export const ALL_LIFTS: ReadonlyArray<Lift> = ["S", "B", "D", "M", "P", "I"];

const POWERLIFTING_LIFTS: ReadonlyArray<Lift> = ["S", "B", "D"];
const STREETLIFTING_LIFTS: ReadonlyArray<Lift> = ["M", "P", "I", "S"];

// The lifts of a sport, in the order they are contested.
export const getLiftsForSport = (sport: Sport): ReadonlyArray<Lift> => {
  switch (sport) {
    case "powerlifting":
      return POWERLIFTING_LIFTS;
    case "streetlifting":
      return STREETLIFTING_LIFTS;
    default:
      checkExhausted(sport);
      return POWERLIFTING_LIFTS;
  }
};

// The events a meet of this sport can offer, in display order.
export const getEventsForSport = (sport: Sport): ReadonlyArray<Event> => {
  switch (sport) {
    case "powerlifting":
      return ["SBD", "BD", "SB", "SD", "S", "B", "D"];
    case "streetlifting":
      return ["MPIS", "PI", "MPI", "PIS", "M", "P", "I", "S", "MP", "MI", "MS", "PS", "IS", "MPS", "MIS"];
    default:
      checkExhausted(sport);
      return [];
  }
};

// Presentation order of events across both sports, for sorting result categories.
const EVENT_SORT_ORDER: ReadonlyArray<Event> = [
  ...getEventsForSport("powerlifting"),
  ...getEventsForSport("streetlifting"),
];
export const getEventSortOrder = (event: Event): number => {
  return EVENT_SORT_ORDER.indexOf(event);
};

// Whether a formula is a streetlifting RIS formula.
export const isRisFormula = (formula: Formula): boolean => {
  return formula === "RIS 2024" || formula === "RIS 2025" || formula === "RIS 2026";
};

// The event in which a lifter contests every lift of the sport.
export const getFullEventForSport = (sport: Sport): Event => {
  switch (sport) {
    case "powerlifting":
      return "SBD";
    case "streetlifting":
      return "MPIS";
    default:
      checkExhausted(sport);
      return "SBD";
  }
};

// The lifts of an event, in the order they are contested.
export const getLiftsInEvent = (event: Event): Array<Lift> => {
  return event.split("") as Array<Lift>;
};

// The events a meet holds, in display order. A meet without a list holds
// every event of its sport.
export const getMeetEvents = (meet: MeetState): ReadonlyArray<Event> => {
  const events = getEventsForSport(meet.sport).filter((event) => meet.meetEvents.includes(event));
  return events.length > 0 ? events : getEventsForSport(meet.sport);
};

// The event a newly registered lifter starts in.
export const getDefaultEvent = (meet: MeetState): Event => {
  return getMeetEvents(meet)[0] ?? getFullEventForSport(meet.sport);
};

// The lifts of a sport contested in any of the events, in lifting order.
export const getLiftsOfEvents = (sport: Sport, events: ReadonlyArray<Event>): Array<Lift> => {
  return getLiftsForSport(sport).filter((lift) => events.some((event) => event.includes(lift)));
};

// The lifts the meet contests, in lifting order: those of its events, plus any
// lift of an event a lifter was registered in anyway. Powerlifting meets
// always show every lift, as they always have.
export const getMeetLifts = (
  meet: MeetState,
  entries: ReadonlyArray<{ events: ReadonlyArray<Event> }> = [],
): Array<Lift> => {
  if (meet.sport === "powerlifting") return [...getLiftsForSport(meet.sport)];
  const events = [...getMeetEvents(meet), ...entries.flatMap((entry) => entry.events)];
  return getLiftsOfEvents(meet.sport, events);
};

// Whether an event belongs to the given sport.
export const isEventInSport = (event: Event, sport: Sport): boolean => {
  return getEventsForSport(sport).includes(event);
};

// Whether a lift is loaded by hanging plates from a dip belt, rather than onto a bar.
export const isBeltLift = (lift: Lift): boolean => {
  return lift === "M" || lift === "P" || lift === "I";
};

// The fixed weight that every attempt of this lift includes: bar and collars,
// or the dip belt and chain for streetlifting belt lifts.
export const getBarAndCollarsWeightKg = (meet: MeetState, lift: Lift): number => {
  switch (lift) {
    case "S":
      return meet.squatBarAndCollarsWeightKg;
    case "B":
      return meet.benchBarAndCollarsWeightKg;
    case "D":
      return meet.deadliftBarAndCollarsWeightKg;
    case "M":
      return meet.muscleupBeltWeightKg;
    case "P":
      return meet.pullupBeltWeightKg;
    case "I":
      return meet.dipsBeltWeightKg;
    default:
      checkExhausted(lift);
      return 0;
  }
};

// Translation ID for the full name of a lift, like "Muscle-up".
export const liftToTranslationId = (lift: Lift): TranslationId => {
  switch (lift) {
    case "S":
      return "lift.squat";
    case "B":
      return "lift.bench";
    case "D":
      return "lift.deadlift";
    case "M":
      return "lift.muscleup";
    case "P":
      return "lift.pullup";
    case "I":
      return "lift.dips";
    default:
      checkExhausted(lift);
      return "lift.squat";
  }
};

// Translation ID for the short column header of a lift, like "MU".
export const liftToShortTranslationId = (lift: Lift): TranslationId => {
  switch (lift) {
    case "S":
      return "lift.squat-short";
    case "B":
      return "lift.bench-short";
    case "D":
      return "lift.deadlift-short";
    case "M":
      return "lift.muscleup-short";
    case "P":
      return "lift.pullup-short";
    case "I":
      return "lift.dips-short";
    default:
      checkExhausted(lift);
      return "lift.squat-short";
  }
};

// Defaults applied when a meet switches sport, so the director starts from
// sensible rules rather than the other sport's.
export const getSportDefaults = (sport: Sport): Partial<MeetState> => {
  switch (sport) {
    case "powerlifting":
      return {
        sport,
        meetEvents: [],
        formula: "Wilks",
        ageCoefficients: "FosterMcCulloch",
      };
    case "streetlifting":
      return {
        sport,
        meetEvents: ["MPIS"],
        formula: "RIS 2026",
        ageCoefficients: "None",
        // OpenStreetlifting's standard classes.
        weightClassesKgMen: [66, 73, 80, 87, 94, 101],
        weightClassesKgWomen: [52, 57, 63, 70],
        weightClassesKgMx: [],
        combineSleevesAndWraps: false,
        combineSingleAndMulti: false,
        // Streetlifting totals are plain sums of the best lifts.
        roundTotalsDown: false,
      };
    default:
      checkExhausted(sport);
      return {};
  }
};

// The equipment a lifter registers with by default.
export const getDefaultEquipment = (sport: Sport): Equipment => {
  switch (sport) {
    case "powerlifting":
      return "Sleeves";
    case "streetlifting":
      // Streetlifting has no equipment categories; "Bare" stands for "Raw".
      return "Bare";
    default:
      checkExhausted(sport);
      return "Sleeves";
  }
};

// The scoring formulas offered for a sport, in display order.
export const getFormulasForSport = (sport: Sport): ReadonlyArray<Formula> => {
  switch (sport) {
    case "powerlifting":
      return [
        "AH",
        "Bodyweight Multiple",
        "Dots",
        "Glossbrenner",
        "IPF GL Points",
        "IPF Points",
        "NASA Points",
        "Reshel",
        "Schwartz/Malone",
        "Total",
        "Wilks2020",
        "Wilks",
      ];
    case "streetlifting":
      // Bodyweight Multiple ranks pound for pound: the total over bodyweight.
      return ["RIS 2026", "RIS 2025", "RIS 2024", "Bodyweight Multiple", "Total"];
    default:
      checkExhausted(sport);
      return [];
  }
};

// ---------------------------------------------------------------------------
// Bodyweight attempts.
//
// Streetlifting attempts record the weight added to the lifter's bodyweight,
// and an attempt with nothing added (0kg) is common, especially on muscle-ups.
// Everywhere else in OpenLifter, a weight of 0 means "no attempt declared",
// so a declared 0kg attempt is stored as this sentinel instead.
//
// Code that needs the real weight must use attemptKg(). Code that only checks
// whether an attempt was declared can keep comparing against 0.
// ---------------------------------------------------------------------------

export const BODYWEIGHT_ATTEMPT_KG = -0.001;

// Whether a stored weight represents a declared attempt.
export const isAttemptDeclared = (storedKg: number): boolean => {
  return storedKg !== 0;
};

// Whether a stored weight is a declared bodyweight-only attempt.
export const isBodyweightAttempt = (storedKg: number): boolean => {
  return storedKg < 0;
};

// The actual weight of a stored attempt, mapping the bodyweight sentinel to 0.
export const attemptKg = (storedKg: number): number => {
  return storedKg < 0 ? 0 : storedKg;
};

// Converts a weight entered by the user into its stored form.
// A 0kg entry is only a declared attempt for lifts that allow bodyweight attempts.
export const toStoredAttemptKg = (lift: Lift, enteredKg: number): number => {
  if (enteredKg === 0 && isBeltLift(lift)) return BODYWEIGHT_ATTEMPT_KG;
  return enteredKg;
};
