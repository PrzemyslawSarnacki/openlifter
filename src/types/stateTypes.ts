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

// Defines all the project-wide shared Redux state types in a single place.
//
// Because the Redux store is immutable, all types are internally prefixed
// with the "readonly " covariant type, which makes them immutable.

import {
  DeclarationClock,
  Judgment,
  MeetRecord,
  RefereeInput,
  RefereeLights,
  Entry,
  Event,
  Flight,
  Formula,
  Language,
  Lift,
  Plate,
  AgeCoefficients,
  Sport,
} from "./dataTypes";

export type VersionsState = {
  readonly stateVersion: string;
  readonly releaseVersion: string;
};

export type MeetState = {
  // Sanction Information.
  readonly sport: Sport;
  // The events this meet holds, like ["MPIS", "PI"]. Empty means every
  // event of the sport, which is how powerlifting meets are run.
  readonly meetEvents: ReadonlyArray<Event>;
  readonly name: string;
  readonly country: string;
  readonly state: string;
  readonly city: string;
  readonly federation: string;
  readonly date: string;
  readonly lengthDays: number;
  readonly platformsOnDays: ReadonlyArray<number>;
  readonly ageCoefficients: AgeCoefficients;

  // Competition Rules.
  readonly divisions: ReadonlyArray<string>;
  readonly weightClassesKgMen: ReadonlyArray<number>;
  readonly weightClassesKgWomen: ReadonlyArray<number>;
  readonly weightClassesKgMx: ReadonlyArray<number>;
  readonly formula: Formula;
  readonly combineSleevesAndWraps: boolean;
  readonly combineSingleAndMulti: boolean;
  readonly allow4thAttempts: boolean;
  readonly declarationTimerSeconds: number; // Time to declare the 2nd and 3rd attempts; 0 is off.
  readonly declarationIncreaseKg: number; // Added after a good lift when time runs out.
  readonly minAttemptIncreaseKg: number; // Least increase after a good lift; 0 is none.
  readonly records: ReadonlyArray<MeetRecord>; // Records lifters may break at this meet.
  readonly roundTotalsDown: boolean;

  // Weights and Loading Setup.
  readonly inKg: boolean;
  readonly squatBarAndCollarsWeightKg: number;
  readonly benchBarAndCollarsWeightKg: number;
  readonly deadliftBarAndCollarsWeightKg: number;

  // Streetlifting: weight of the dip belt and chain for each belt lift.
  // Plates are hung from the belt, so these play the role of the bar.
  readonly muscleupBeltWeightKg: number;
  readonly pullupBeltWeightKg: number;
  readonly dipsBeltWeightKg: number;
  readonly plates: ReadonlyArray<Readonly<Plate>>;
  readonly showAlternateUnits: boolean;
};

export type RegistrationState = {
  readonly nextEntryId: number;
  readonly entries: ReadonlyArray<Readonly<Entry>>;
  readonly lookup: {
    readonly [id: number]: number;
  };
};

export type LiftingState = {
  readonly day: number;
  readonly platform: number;
  readonly flight: Flight;
  readonly lift: Lift;
  readonly overrideAttempt: number | null;
  readonly overrideEntryId: number | null;
  readonly columnDivisionWidthPx: number;
  readonly declarationClocks: ReadonlyArray<DeclarationClock>;
  readonly judgmentHistory: ReadonlyArray<Judgment>; // The latest last.
  readonly refereeInput: RefereeInput;
  readonly refereeLights: RefereeLights | null;
};

export type GlobalState = {
  readonly versions: VersionsState;
  readonly language: Language;
  readonly meet: MeetState;
  readonly registration: RegistrationState;
  readonly lifting: LiftingState;
};
