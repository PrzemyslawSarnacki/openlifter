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

// One-tap attempt weights, so nobody has to type an exact number: the same
// weight again after a miss, or the previous weight plus a usual jump. Used
// by lifters' phones, the self-service tablet and the scoring table.
// Also: how many attempts until a lifter is up, for timing warm-ups.

import { liftToStatusFieldName } from "./entry";
import { getLiftingOrder } from "./liftingOrder";
import { attemptKg } from "./sport";
import { kg2lbs } from "./units";

import { Entry, Lift } from "../types/dataTypes";
import { GlobalState, MeetState } from "../types/stateTypes";
import { getLastTakenAttempt } from "./declines";

const round = (value: number, step: number): number => Math.round(value / step) * step;

// The jumps offered, in the meet's unit.
export const getQuickJumps = (meet: Pick<MeetState, "sport" | "inKg">): Array<number> => {
  if (meet.sport === "streetlifting") return meet.inKg ? [1.25, 2.5, 5] : [2.5, 5, 10];
  return meet.inKg ? [2.5, 5, 10] : [5, 10, 20];
};

// The step of the − and + buttons, in the meet's unit.
export const getFineStep = (meet: Pick<MeetState, "sport" | "inKg">): number => {
  if (meet.sport === "streetlifting") return meet.inKg ? 1.25 : 2.5;
  return meet.inKg ? 2.5 : 5;
};

export type QuickAttempt = {
  label: string; // Like "Same" or "+2.5".
  same: boolean; // The previous weight again.
  value: number; // The weight, in the meet's unit, as it would be typed.
};

// The quick choices for an attempt after the first: the same weight after a
// miss, then the previous weight plus each jump. None for a first attempt.
export const getQuickAttempts = (meet: MeetState, entry: Entry, lift: Lift, attempt: number): Array<QuickAttempt> => {
  // From the latest attempt taken: a declined one has no weight to go from.
  const last = getLastTakenAttempt(entry, lift, attempt);
  if (attempt < 2 || last === null) return [];
  const previousKg = attemptKg(last.storedKg);
  const previous = meet.inKg ? previousKg : round(kg2lbs(previousKg), 0.5);
  const missed = last.status === -1;
  const choices: Array<QuickAttempt> = [];
  if (missed) choices.push({ label: "", same: true, value: previous });
  for (const jump of getQuickJumps(meet)) {
    choices.push({ label: "+" + jump, same: false, value: round(previous + jump, 0.25) });
  }
  return choices;
};

// How many attempts come before this lifter's next one in the current lift,
// or null if they aren't in it or haven't declared their next attempt.
export const getAttemptsBefore = (state: GlobalState, entryId: number): number | null => {
  const { lifting } = state;
  let entries = state.registration.entries.filter(
    (e) => e.day === lifting.day && e.platform === lifting.platform && e.flight === lifting.flight,
  );
  if (!entries.some((e) => e.id === entryId)) return null;
  const statusField = liftToStatusFieldName(lifting.lift);

  // Pretend each lifter in turn has lifted, until it's this one's turn.
  let current = lifting;
  for (let count = 0; count <= entries.length * 5; count++) {
    const order = getLiftingOrder(entries, current);
    if (order.currentEntryId === null) return null;
    if (order.currentEntryId === entryId) return count;
    const upId = order.currentEntryId;
    const attemptIndex = order.attemptOneIndexed - 1;
    entries = entries.map((e) => {
      if (e.id !== upId) return e;
      const statuses = e[statusField].slice();
      statuses[attemptIndex] = 1;
      return { ...e, [statusField]: statuses };
    });
    current = { ...current, overrideAttempt: null, overrideEntryId: null };
  }
  return null;
};
