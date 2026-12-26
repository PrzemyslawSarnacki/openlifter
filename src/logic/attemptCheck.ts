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

// Whether a weight may be declared for an attempt, and if not, why. Used by
// the Lifting page and for declarations from lifters' phones.

import { liftToAttemptFieldName, liftToStatusFieldName } from "./entry";
import { attemptKg, toStoredAttemptKg } from "./sport";
import { lbs2kg } from "./units";

import { Entry, Lift, Sport, TranslationId } from "../types/dataTypes";

export type AttemptProblem = { level: "error" | "warning"; id: TranslationId };

export const checkAttemptWeight = (
  entry: Entry,
  lift: Lift,
  attemptOneIndexed: number,
  typed: number, // As typed, in the meet's unit.
  inKg: boolean,
  sport: Sport,
  minAttemptIncreaseKg: number,
): AttemptProblem | null => {
  // Handle all errors before all warnings.
  if (isNaN(typed) || !isFinite(typed) || typed < 0) return { level: "error", id: "lifting.attempt-not-a-weight" };

  // The bar weight must be monotonically increasing between attempts.
  if (attemptOneIndexed > 1) {
    // Compare in stored form, so a 0 matches a previous bodyweight attempt.
    const asKg = toStoredAttemptKg(lift, inKg ? typed : lbs2kg(typed));
    const weights = entry[liftToAttemptFieldName(lift)];
    const statuses = entry[liftToStatusFieldName(lift)];
    const prevAttemptOneIndexed = attemptOneIndexed - 1;

    // Check for validity against all previous attempts.
    for (let i = 0; i < prevAttemptOneIndexed; ++i) {
      // Disallow this weight if it's a decrease from a previous attempt.
      if (weights[i] > asKg) return { level: "error", id: "lifting.attempt-lower" };

      if (weights[i] === asKg) {
        // Disallow this weight if it was already successfully lifted.
        if (statuses[i] === 1) return { level: "error", id: "lifting.attempt-already-made" };

        // If the weight is a repeat but has no status, allow it, but complain.
        if (statuses[i] === 0) return { level: "warning", id: "lifting.attempt-repeat" };
      }
    }

    // The meet may require a minimum increase after a good lift.
    const prevKg = weights[prevAttemptOneIndexed - 1];
    if (minAttemptIncreaseKg > 0 && statuses[prevAttemptOneIndexed - 1] === 1) {
      if (attemptKg(asKg) - attemptKg(prevKg) < minAttemptIncreaseKg - 0.001) {
        return { level: "warning", id: "lifting.attempt-below-min-increase" };
      }
    }
  }

  // Streetlifting loads in finer increments than powerlifting.
  const increment = sport === "streetlifting" ? 0.25 : 2.5;
  if (typed % increment !== 0) return { level: "warning", id: "lifting.attempt-odd-increment" };
  return null;
};
