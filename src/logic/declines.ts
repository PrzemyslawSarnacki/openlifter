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

// Declined (passed) attempts. A declined attempt keeps no weight and no
// decision, as an attempt never declared does, so totals, records and exports
// treat it as not taken. The entry remembers it was declined, so that the
// declaration clock doesn't set a weight for it and lifters move on to their
// next attempt.

import { Entry, LiftStatus, Lift } from "../types/dataTypes";
import { liftToAttemptFieldName, liftToStatusFieldName } from "./entry";

const declineKey = (lift: Lift, attemptOneIndexed: number): string => `${lift}${attemptOneIndexed}`;

export const isAttemptDeclined = (entry: Entry, lift: Lift, attemptOneIndexed: number): boolean =>
  (entry.declined ?? []).includes(declineKey(lift, attemptOneIndexed));

// Whether an attempt needs nothing more: judged, or declined.
export const isAttemptFinished = (entry: Entry, lift: Lift, attemptOneIndexed: number): boolean =>
  entry[liftToStatusFieldName(lift)][attemptOneIndexed - 1] !== 0 || isAttemptDeclined(entry, lift, attemptOneIndexed);

// The entry after declining an attempt: no weight, and remembered as declined.
export const withDeclined = (entry: Entry, lift: Lift, attemptOneIndexed: number): Entry => {
  const field = liftToAttemptFieldName(lift);
  if (entry[liftToStatusFieldName(lift)][attemptOneIndexed - 1] !== 0) return entry;
  const weights = entry[field].slice();
  weights[attemptOneIndexed - 1] = 0;
  const key = declineKey(lift, attemptOneIndexed);
  const declined = (entry.declined ?? []).filter((k) => k !== key).concat(key);
  return { ...entry, [field]: weights, declined };
};

// The entry after a weight was entered for an attempt, which undoes declining it.
export const withoutDeclined = (entry: Entry, lift: Lift, attemptOneIndexed: number): Entry => {
  if (!isAttemptDeclined(entry, lift, attemptOneIndexed)) return entry;
  const key = declineKey(lift, attemptOneIndexed);
  return { ...entry, declined: (entry.declined ?? []).filter((k) => k !== key) };
};

// The latest attempt taken before the given one, skipping declined ones.
export const getLastTakenAttempt = (
  entry: Entry,
  lift: Lift,
  beforeAttemptOneIndexed: number,
): { storedKg: number; status: LiftStatus } | null => {
  const weights = entry[liftToAttemptFieldName(lift)];
  const statuses = entry[liftToStatusFieldName(lift)];
  for (let i = beforeAttemptOneIndexed - 2; i >= 0; i--) {
    if (statuses[i] !== 0) return { storedKg: weights[i], status: statuses[i] };
  }
  return null;
};
