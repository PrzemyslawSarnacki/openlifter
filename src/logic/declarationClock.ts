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

// The declaration clock: after a lifter's 1st or 2nd attempt is judged, they
// have a set time (often one minute) to declare the weight of the next one.
//
// If time runs out first, the attempt is set for the lifter: a set increase
// (2.5 kg unless the meet says otherwise) after a good lift, or the same
// weight again after a missed one.
//
// Only the moment each clock started is stored. Whether it still runs is
// worked out from the entry: it stops once the next attempt is declared, and
// disappears if the judged attempt is reset.

import { liftToAttemptFieldName, liftToStatusFieldName } from "./entry";
import { attemptKg, isAttemptDeclared } from "./sport";

import { DeclarationClock, Entry } from "../types/dataTypes";
import { EnterAttemptAction, MarkLiftAction } from "../types/actionTypes";
import { GlobalState, MeetState } from "../types/stateTypes";
import { isAttemptDeclined } from "./declines";

// Clocks older than this are dropped from the saved state.
const KEEP_MS = 60 * 60 * 1000;

// After time runs out, the weight that was set still shows for this long.
export const TIMED_OUT_SHOWN_SECONDS = 15;

export type PendingDeclaration = {
  entry: Entry;
  attemptOneIndexed: number; // The attempt to be declared.
  secondsLeft: number; // Negative once time is up.
  timedOut: boolean; // Time ran out and the attempt was set for the lifter.
};

// An attempt the clock must set, because time ran out.
export type TimedOutDeclaration = {
  entryId: number;
  lift: DeclarationClock["lift"];
  attemptOneIndexed: number;
  weightKg: number; // As stored: a bodyweight attempt keeps its marker.
};

// The weight given to a lifter who didn't declare in time: the meet's
// increase more than a good lift, or the same weight after a miss.
export const getTimedOutWeightKg = (
  meet: MeetState,
  entry: Entry,
  lift: DeclarationClock["lift"],
  attemptOneIndexed: number,
): number => {
  const judgedKg = entry[liftToAttemptFieldName(lift)][attemptOneIndexed - 2];
  const judged = entry[liftToStatusFieldName(lift)][attemptOneIndexed - 2];
  if (judged !== 1) return judgedKg;
  // A bar loads in pairs of plates, so the squat goes up by at least 2.5 kg.
  const increaseKg = meet.declarationIncreaseKg ?? 2.5;
  return attemptKg(judgedKg) + (lift === "S" ? Math.max(increaseKg, 2.5) : increaseKg);
};

// Starts the clock for the attempt after the one just judged.
// The 3rd attempt starts no clock: a 4th attempt is only for records.
export const startDeclarationClock = (
  clocks: ReadonlyArray<DeclarationClock>,
  action: MarkLiftAction,
): ReadonlyArray<DeclarationClock> => {
  if (action.atMs === undefined) return clocks;
  const kept = clocks.filter(
    (c) => !(c.entryId === action.entryId && c.lift === action.lift) && action.atMs! - c.startedMs < KEEP_MS,
  );
  if (action.attemptOneIndexed >= 3) return kept;
  return [
    ...kept,
    {
      entryId: action.entryId,
      lift: action.lift,
      attemptOneIndexed: action.attemptOneIndexed + 1,
      startedMs: action.atMs,
    },
  ];
};

// Records that time ran out on a clock and its attempt was set.
export const markDeclarationTimedOut = (
  clocks: ReadonlyArray<DeclarationClock>,
  action: EnterAttemptAction,
): ReadonlyArray<DeclarationClock> =>
  clocks.map((c) =>
    c.entryId === action.entryId && c.lift === action.lift && c.attemptOneIndexed === action.attemptOneIndexed
      ? { ...c, timedOut: true }
      : c,
  );

type ClockInfo = { clock: DeclarationClock; entry: Entry; secondsLeft: number; declared: boolean };

// The clocks of lifters who still have a judged attempt to follow up.
const getRunningClocks = (state: GlobalState, nowMs: number): Array<ClockInfo> => {
  const limit = state.meet.declarationTimerSeconds;
  if (!limit || limit <= 0) return [];

  const running: Array<ClockInfo> = [];
  for (const clock of state.lifting.declarationClocks ?? []) {
    const index = state.registration.lookup[clock.entryId];
    const entry = index === undefined ? undefined : state.registration.entries[index];
    if (entry === undefined || entry.id !== clock.entryId) continue;

    // The judged attempt was reset, or the lifter declined the next one.
    if (entry[liftToStatusFieldName(clock.lift)][clock.attemptOneIndexed - 2] === 0) continue;
    if (isAttemptDeclined(entry, clock.lift, clock.attemptOneIndexed)) continue;

    const declared = isAttemptDeclared(entry[liftToAttemptFieldName(clock.lift)][clock.attemptOneIndexed - 1]);
    const secondsLeft = limit - Math.floor((nowMs - clock.startedMs) / 1000);
    running.push({ clock, entry, secondsLeft, declared });
  }
  return running;
};

// The attempts to set because their lifters ran out of time.
export const getTimedOutDeclarations = (state: GlobalState, nowMs: number): Array<TimedOutDeclaration> =>
  getRunningClocks(state, nowMs)
    .filter((c) => !c.declared && !c.clock.timedOut && c.secondsLeft <= 0)
    .map(({ clock, entry }) => ({
      entryId: clock.entryId,
      lift: clock.lift,
      attemptOneIndexed: clock.attemptOneIndexed,
      weightKg: getTimedOutWeightKg(state.meet, entry, clock.lift, clock.attemptOneIndexed),
    }));

// What to show for the current lift: who still has to declare, most urgent
// first, and for a short while whose attempt was set when time ran out.
export const getPendingDeclarations = (state: GlobalState, nowMs: number): Array<PendingDeclaration> =>
  getRunningClocks(state, nowMs)
    .filter(({ clock, secondsLeft, declared }) => {
      if (clock.lift !== state.lifting.lift) return false;
      if (clock.timedOut) return declared && secondsLeft > -TIMED_OUT_SHOWN_SECONDS;
      return !declared;
    })
    .map(({ clock, entry, secondsLeft }) => ({
      entry,
      attemptOneIndexed: clock.attemptOneIndexed,
      secondsLeft,
      timedOut: clock.timedOut === true,
    }))
    .sort((a, b) => a.secondsLeft - b.secondsLeft);

// Like "0:42". Time that is up shows as "0:00".
export const formatClock = (secondsLeft: number): string => {
  const s = Math.max(0, secondsLeft);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
