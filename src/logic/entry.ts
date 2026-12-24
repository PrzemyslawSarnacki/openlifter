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

// Defines logic for creating and working with Entry objects.

import { Entry, Lift, Event, FieldKg, FieldStatus } from "../types/dataTypes";
import { checkExhausted } from "../types/utils";
import { MeetState } from "../types/stateTypes";
import { ALL_LIFTS, attemptKg, getLiftsInEvent } from "./sport";

// Length of {squat,bench,deadlift}{Kg,Status} in each Entry.
export const MAX_ATTEMPTS = 5;

export const newDefaultEntry = (id: number): Entry => {
  return {
    // Bookkeeping internal information for OpenLifter.
    id: id, // The global unique ID of this registration.

    // Information about when the lifter is scheduled to lift.
    day: 1, // The day on which the lifter is lifting.
    platform: 1, // The platform on which the lifter is lifting.
    flight: "A", // The flight in which the lifter is lifting.

    // Information about the lifter themselves.
    name: "", // The lifter's name.
    sex: "M", // The lifter's sex.
    birthDate: "", // The lifter's birthdate (YYYY-MM-DD).
    age: 0, // The lifter's age in years
    country: "", // Lifter's home country, or blank.
    state: "", // Lifter's home state, or blank.
    intendedWeightClassKg: "", // The weightclass for which the lifter registered.
    equipment: "Sleeves", // The equipment category for which the lifter registered.
    divisions: [], // A list of divisions the lifter entered.
    events: [], // A list of events the lifter entered.

    // Metadata about the lifter, assigned by the meet director.
    lot: 0, // The lifter's lot number, for breaking ties in lifting order.
    memberId: "", // Optional federation MemberID, for reporting in results.
    paid: false, // Used by the meet director for tracking whether the lifter paid.
    team: "", // Optional. Only used in the final results export.
    guest: false, // Optional. Marks the lifter as a guest, who cannot place in rankings.
    notes: "", // Free-form text for the meet director to use as a scratchpad.

    // Information added on the "Weigh-ins" page.
    // But we might as well track it in this object.
    bodyweightKg: 0.0,
    squatRackInfo: "", // A freeform string for the benefit of the loaders.
    benchRackInfo: "", // A freeform string for the benefit of the loaders.

    // Lifting information. Weights always stored internally in kg.
    squatKg: [0.0, 0.0, 0.0, 0.0, 0.0],
    benchKg: [0.0, 0.0, 0.0, 0.0, 0.0],
    deadliftKg: [0.0, 0.0, 0.0, 0.0, 0.0],

    // Lifting information, success state:
    //  -1 => No Lift.
    //   0 => Not Yet Done.
    //   1 => Good Lift.
    //
    // Note that this system has the property where corresponding (kg*status)
    // produces the SquatXKg as expected by the main OpenPowerlifting CSV format.
    squatStatus: [0, 0, 0, 0, 0],
    benchStatus: [0, 0, 0, 0, 0],
    deadliftStatus: [0, 0, 0, 0, 0],

    // Streetlifting lifts. The streetlifting squat shares squatKg/squatStatus.
    muscleupKg: [0.0, 0.0, 0.0, 0.0, 0.0],
    pullupKg: [0.0, 0.0, 0.0, 0.0, 0.0],
    dipsKg: [0.0, 0.0, 0.0, 0.0, 0.0],
    muscleupStatus: [0, 0, 0, 0, 0],
    pullupStatus: [0, 0, 0, 0, 0],
    dipsStatus: [0, 0, 0, 0, 0],
  };
};

// Gets the lifter's age, possibly by inferring it from birthDate.
// If the age couldn't be determined, returns 0.
export const getAge = (entry: Entry, meetDate: string): number => {
  // If the user overrode the Age manually, just take that.
  if (entry.age > 0) return entry.age;

  // If no birthDate is provided, nothing more can be done.
  if (entry.birthDate === "") return 0;

  // Infer the age given {meetDate, birthDate, day}.
  let [my, mm, md] = meetDate.split("-").map((s) => Number(s));
  const [by, bm, bd] = entry.birthDate.split("-").map((s) => Number(s));

  // Advance the day counter if necessary.
  // FIXME: This logic assumes that each month has exactly 31 days.
  if (entry.day > 1) {
    md += entry.day - 1;
    if (md > 31) {
      md -= 31;
      mm += 1;
    }
    if (mm > 12) {
      md -= 12;
      my += 1;
    }
  }

  const years = my - by;
  if (years <= 0) return 0;

  // If their birthday occurred in the most recent year, just diff years.
  if (bm < mm || (bm === mm && bd <= md)) {
    return years;
  }

  // Otherwise, their birthday did not occur yet, so this year doesn't count.
  return years - 1;
};

// Gets the best successful attempt of a lift among the first `count` attempts.
// Bodyweight attempts count as 0kg.
const getBestOfAttemptsKg = (entry: Entry, lift: Lift, count: number): number => {
  const weights = entry[liftToAttemptFieldName(lift)];
  const statuses = entry[liftToStatusFieldName(lift)];
  let best = 0.0;
  for (let i = 0; i < count; i++) {
    if (statuses[i] === 1) {
      best = Math.max(best, attemptKg(weights[i]));
    }
  }
  return best;
};

// Gets the best attempt of a lift, including extra attempts that don't count for the total.
export const getBest5LiftKg = (entry: Entry, lift: Lift): number => getBestOfAttemptsKg(entry, lift, MAX_ATTEMPTS);

// Gets the best of the first 3 attempts of a lift, which count for the total.
export const getBest3LiftKg = (entry: Entry, lift: Lift): number => getBestOfAttemptsKg(entry, lift, 3);

// Gets the best squat, including extra attempts that don't count for the total.
export const getBest5SquatKg = (entry: Entry): number => getBest5LiftKg(entry, "S");

// Gets the best bench, including extra attempts that don't count for the total.
export const getBest5BenchKg = (entry: Entry): number => getBest5LiftKg(entry, "B");

// Gets the best deadlift, including extra attempts that don't count for the total.
export const getBest5DeadliftKg = (entry: Entry): number => getBest5LiftKg(entry, "D");

export const getBest3SquatKg = (entry: Entry): number => getBest3LiftKg(entry, "S");
export const getBest3BenchKg = (entry: Entry): number => getBest3LiftKg(entry, "B");
export const getBest3DeadliftKg = (entry: Entry): number => getBest3LiftKg(entry, "D");

// Whether any of the first 3 attempts of a lift succeeded.
// This is checked by status, because a successful bodyweight attempt weighs 0kg.
export const hasGoodLift = (entry: Entry, lift: Lift): boolean => {
  const statuses = entry[liftToStatusFieldName(lift)];
  return statuses[0] === 1 || statuses[1] === 1 || statuses[2] === 1;
};

// Calculate entry's total based on meet's configured rounding factor, and
// best lifts
const sumTotal = (meetState: MeetState, bestLifts: Array<number>): number => {
  let total = 0;
  if (meetState.roundTotalsDown) {
    const totalRoundingFactor = meetState.inKg ? 2.5 : 5;
    for (const bestLift of bestLifts) {
      const roundedBestLift = Math.floor(bestLift / totalRoundingFactor) * totalRoundingFactor;
      total += roundedBestLift;
    }
  } else {
    for (const bestLift of bestLifts) {
      total += bestLift;
    }
  }
  return total;
};

// Helper for the projected total of a single lift.
// Returns null if the lifter has bombed out of that lift so far.
const getProjectedLiftKg = (entry: Entry, lift: Lift): number | null => {
  const weights = entry[liftToAttemptFieldName(lift)];
  const statuses = entry[liftToStatusFieldName(lift)];

  let best = 0.0;
  if (statuses[0] >= 0) best = Math.max(best, attemptKg(weights[0]));
  if (statuses[1] > 0) best = Math.max(best, attemptKg(weights[1]));
  if (statuses[2] > 0) best = Math.max(best, attemptKg(weights[2]));

  // If there was no attempted success for a single lift, the total is zero.
  if (statuses[0] === -1 && !hasGoodLift(entry, lift)) return null;
  return best;
};

// The ProjectedTotal optimistically assumes that lifters will get *first* attempts
// that have not yet been taken. It is used for calculating a total while lifters
// are still squatting and benching.
//
// 2nd and 3rd attempts are treated normally, where they only count toward the
// total if they have been successful.
//
// Lifts outside the lifter's sport are always empty, so all lifts are summed.
export const getProjectedTotalKg = (meetState: MeetState, entry: Entry): number => {
  const bestLifts: Array<number> = [];
  for (const lift of ALL_LIFTS) {
    const best = getProjectedLiftKg(entry, lift);
    if (best === null) return 0.0;
    bestLifts.push(best);
  }
  return sumTotal(meetState, bestLifts);
};

export const getProjectedEventTotalKg = (meetState: MeetState, entry: Entry, event: Event): number => {
  const bestLifts: Array<number> = [];
  for (const lift of ALL_LIFTS) {
    const best = getProjectedLiftKg(entry, lift);
    if (best === null) return 0.0;
    if (event.includes(lift)) bestLifts.push(best);
  }
  return sumTotal(meetState, bestLifts);
};

// The Total is the sum of best of the first 3 attempts of each lift.
export const getFinalTotalKg = (meetState: MeetState, entry: Entry): number => {
  const bestLifts: Array<number> = [];
  for (const lift of ALL_LIFTS) {
    // If there was no attempted success for a single lift, return zero.
    const statuses = entry[liftToStatusFieldName(lift)];
    if (statuses[0] === -1 && !hasGoodLift(entry, lift)) return 0.0;
    bestLifts.push(getBest3LiftKg(entry, lift));
  }
  return sumTotal(meetState, bestLifts);
};

// Whether the lifter has a final total so far: no lift bombed out, and at
// least one good lift. Equivalent to a nonzero total in powerlifting, but also
// correct for streetlifting, where good lifts can weigh 0kg.
export const hasFinalTotal = (entry: Entry): boolean => {
  let anyGoodLift = false;
  for (const lift of ALL_LIFTS) {
    const good = hasGoodLift(entry, lift);
    if (entry[liftToStatusFieldName(lift)][0] === -1 && !good) return false;
    anyGoodLift = anyGoodLift || good;
  }
  return anyGoodLift;
};

// Restricts the total calculation to just for the specified Event.
// Every lift of the event needs a good lift, otherwise the total is zero.
export const getFinalEventTotalKg = (meetState: MeetState, entry: Entry, event: Event): number => {
  const bestLifts: Array<number> = [];
  for (const lift of getLiftsInEvent(event)) {
    if (!hasGoodLift(entry, lift)) return 0.0;
    bestLifts.push(getBest3LiftKg(entry, lift));
  }
  return sumTotal(meetState, bestLifts);
};

// Whether the lifter has a total for the event: a good lift in each of its lifts.
// Unlike checking the total against zero, this is correct for streetlifting,
// where a lifter can total 0kg with bodyweight-only lifts.
export const hasEventTotal = (entry: Entry, event: Event): boolean => {
  return getLiftsInEvent(event).every((lift) => hasGoodLift(entry, lift));
};

// Filter entries to only get lifters that are lifting on a given day
export const getLiftersOnDay = (entries: ReadonlyArray<Entry>, day: number): Array<Entry> => {
  if (!entries) {
    return [];
  }
  return entries.filter((entry) => {
    return entry.day === day;
  });
};

// Convert a lift like "S" to the kg array field name, like "squatKg".
export const liftToAttemptFieldName = (lift: Lift): FieldKg => {
  switch (lift) {
    case "S":
      return "squatKg";
    case "B":
      return "benchKg";
    case "D":
      return "deadliftKg";
    case "M":
      return "muscleupKg";
    case "P":
      return "pullupKg";
    case "I":
      return "dipsKg";
    default:
      checkExhausted(lift);
      return "squatKg";
  }
};

// Convert a lift like "S" to the status array field name, like "squatStatus".
export const liftToStatusFieldName = (lift: Lift): FieldStatus => {
  switch (lift) {
    case "S":
      return "squatStatus";
    case "B":
      return "benchStatus";
    case "D":
      return "deadliftStatus";
    case "M":
      return "muscleupStatus";
    case "P":
      return "pullupStatus";
    case "I":
      return "dipsStatus";
    default:
      checkExhausted(lift);
      return "squatStatus";
  }
};

// Whether the Entry has taken any attempts.
export const entryHasLifted = (entry: Entry): boolean => {
  return ALL_LIFTS.some((lift) => entry[liftToStatusFieldName(lift)][0] !== 0);
};

// Whether any Entry has taken any attempts on the given (day, platform). O(n).
export const liftingPresentOnPlatform = (entries: ReadonlyArray<Entry>, day: number, platform: number): boolean => {
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    if (entry.day !== day || entry.platform !== platform) continue;
    if (entryHasLifted(entry)) return true;
  }
  return false;
};

// Given an array of how many platforms are on each day and the Entries,
// returns an array of arrays of booleans, such that array[day-1][platform-1] is
// true iff at least one Entry corresponding to that (day, platform) has
// taken an attempt.
export const getWhetherPlatformsHaveLifted = (
  platformsOnDays: ReadonlyArray<number>,
  entries: ReadonlyArray<Entry>,
): Array<Array<boolean>> => {
  const ret = [];
  for (let day = 1; day <= platformsOnDays.length; day++) {
    const platformsOnDay = platformsOnDays[day - 1];
    const acc = [];
    for (let platform = 1; platform <= platformsOnDay; platform++) {
      acc.push(liftingPresentOnPlatform(entries, day, platform));
    }
    ret.push(acc);
  }
  return ret;
};
