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

// Defines all the project-wide data types in a single place.

import translations from "../translations";
export type Language = keyof typeof translations;
export type TranslationId = keyof typeof translations.en;

export type Equipment = "Bare" | "Sleeves" | "Wraps" | "Single-ply" | "Multi-ply" | "Unlimited";
// The sport of the meet. OpenLifter runs both powerlifting meets
// (Squat, Bench, Deadlift) and streetlifting meets (Muscle-up, Pull-up, Dips, Squat).
export type Sport = "powerlifting" | "streetlifting";

// Events are the lifts contested, written in the sport's lifting order.
// Lift codes: S=Squat, B=Bench, D=Deadlift, M=Muscle-up, P=Pull-up, I=Dips.
// Dips use "I" because "D" already means Deadlift. Exports translate it back
// to the federation's own letter (OpenStreetlifting uses "D").
export type PowerliftingEvent = "S" | "B" | "D" | "SB" | "SD" | "BD" | "SBD";
export type StreetliftingEvent =
  | "M"
  | "P"
  | "I"
  | "MP"
  | "MI"
  | "MS"
  | "PI"
  | "PS"
  | "IS"
  | "MPI"
  | "MPS"
  | "MIS"
  | "PIS"
  | "MPIS";
export type Event = PowerliftingEvent | StreetliftingEvent;
export type Flight = "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "I" | "J" | "K" | "L" | "M" | "N" | "O" | "P";
export type Formula =
  | "AH"
  | "Bodyweight Multiple"
  | "Dots"
  | "Glossbrenner"
  | "IPF GL Points"
  | "IPF Points"
  | "NASA Points"
  | "Reshel"
  | "Schwartz/Malone"
  | "Total"
  | "RIS 2024"
  | "RIS 2025"
  | "RIS 2026"
  | "Wilks"
  | "Wilks2020";
export type AgeCoefficients = "None" | "FosterMcCulloch";
export type Lift = "S" | "B" | "D" | "M" | "P" | "I";

// Mx (pronounced "Muks" or "Miks") is an honorific that does not indicate gender.
//
// Powerlifting federations use Mx for lifters who do not neatly fall into M or F
// categories. It is typically used as a category for transgender athletes.
export type Sex = "M" | "F" | "Mx";

export type LiftStatus =
  | -1 // Failure.
  | 0 // Not yet taken.
  | 1; // Success.

// Used for mapping Lift -> entry[fieldKg].
export type FieldKg = "squatKg" | "benchKg" | "deadliftKg" | "muscleupKg" | "pullupKg" | "dipsKg";

// Used for mapping Lift -> entry[fieldStatus].
export type FieldStatus =
  | "squatStatus"
  | "benchStatus"
  | "deadliftStatus"
  | "muscleupStatus"
  | "pullupStatus"
  | "dipsStatus";

export type Entry = {
  id: number;
  day: number;
  platform: number;
  flight: Flight;
  name: string;
  sex: Sex;
  birthDate: string;
  age: number;
  country: string;
  state: string;
  intendedWeightClassKg: string;
  equipment: Equipment;
  divisions: Array<string>;
  events: Array<Event>;
  lot: number;
  memberId: string;
  paid: boolean;
  team: string;
  guest: boolean;
  instagram?: string; // Optional to maintain dataVersion compat.
  // Attempts the lifter declined (passed), like "S2". Such an attempt has no
  // weight and no decision. Optional, so older saved meets load unchanged.
  declined?: Array<string>;
  notes: string;
  bodyweightKg: number;
  squatRackInfo: string;
  benchRackInfo: string;
  squatKg: Array<number>;
  benchKg: Array<number>;
  deadliftKg: Array<number>;
  squatStatus: Array<LiftStatus>;
  benchStatus: Array<LiftStatus>;
  deadliftStatus: Array<LiftStatus>;

  // Streetlifting lifts. The streetlifting squat uses squatKg/squatStatus.
  // Weights are the weight added to the lifter's bodyweight.
  muscleupKg: Array<number>;
  pullupKg: Array<number>;
  dipsKg: Array<number>;
  muscleupStatus: Array<LiftStatus>;
  pullupStatus: Array<LiftStatus>;
  dipsStatus: Array<LiftStatus>;
};

// Represents a plate in the configuration.
export type Plate = {
  weightKg: number;
  pairCount: number;
  color: string; // Hexadecimal color code.
};

// Represents a single plate loaded on the bar, for the BarLoad component.
export type LoadedPlate = {
  weightAny: number; // The weight used for display, kg or pounds.
  isAlreadyLoaded: boolean; // Used for diffs: if true, it's rendered faintly.
  color: string; // Hexadecimal color code.
};

// Counts down the time a lifter has to declare their next attempt.
// It starts when the previous attempt is judged.
export type DeclarationClock = {
  readonly entryId: number;
  readonly lift: Lift;
  readonly attemptOneIndexed: number; // The attempt to be declared.
  readonly startedMs: number; // When it started, as from Date.now().
  readonly timedOut?: boolean; // Time ran out, so the attempt was set for the lifter.
};

// A record to beat, as imported from the federation's record list.
export type MeetRecord = {
  readonly sex: Sex;
  readonly weightClass: string; // As shown in results, like "75" or "85+"; "" for any.
  readonly division: string; // "" for any.
  readonly lift: Lift | "total";
  readonly event: Event | ""; // For totals: the event it was set in; "" for any.
  readonly kg: number;
  readonly holder: string;
};

// A referee's decision on an attempt, and the three referees' lights.
export type RefereeDecision = "good" | "bad";
export type RefereeLights = {
  readonly attemptKey: string; // Which attempt, from getAttemptKey().
  readonly decisions: ReadonlyArray<RefereeDecision | null>; // Left, center, right.
};

// Where referee decisions come from: the scoring table's buttons only, three
// keypads on the scoring computer, or the referees' phones via the relay.
export type RefereeInput = "off" | "keyboard" | "relay";

// A Good Lift or No Lift decision, remembered so it can be undone.
export type Judgment = {
  readonly entryId: number;
  readonly lift: Lift;
  readonly attemptOneIndexed: number;
};

export type LiftingOrder = {
  orderedEntries: Array<Entry>;
  attemptOneIndexed: number;
  currentEntryId: number | null;
  nextAttemptOneIndexed: number | null;
  nextEntryId: number | null;
};

// Type used for FormGroup validation.
export type Validation = null | "success" | "warning" | "error";
