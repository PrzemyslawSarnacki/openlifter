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

// Brings saved state up to date with the current state shape.
//
// Streetlifting support added fields to the MeetState and to each Entry.
// The additions are backwards-compatible, so the stateVersion is unchanged:
// state saved before them only needs the new fields filled with defaults.
// This runs on every path that loads state: the browser's saved session,
// "Load from File", and merging another platform's results.

import { Entry } from "../types/dataTypes";
import { GlobalState, MeetState } from "../types/stateTypes";

const emptyKg = (): Array<number> => [0, 0, 0, 0, 0];
const emptyStatus = (): Array<0> => [0, 0, 0, 0, 0];

const meetDefaults: Partial<MeetState> = {
  sport: "powerlifting",
  meetEvents: [],
  declarationTimerSeconds: 0,
  declarationIncreaseKg: 2.5,
  minAttemptIncreaseKg: 0,
  records: [],
  muscleupBeltWeightKg: 0,
  pullupBeltWeightKg: 0,
  dipsBeltWeightKg: 0,
};

// Fills in fields that an Entry from an older OpenLifter lacks.
export const migrateEntry = (entry: Entry): Entry => {
  const partial = entry as Partial<Entry>;
  if (
    partial.muscleupKg !== undefined &&
    partial.pullupKg !== undefined &&
    partial.dipsKg !== undefined &&
    partial.muscleupStatus !== undefined &&
    partial.pullupStatus !== undefined &&
    partial.dipsStatus !== undefined
  ) {
    return entry;
  }
  return {
    ...entry,
    muscleupKg: partial.muscleupKg ?? emptyKg(),
    pullupKg: partial.pullupKg ?? emptyKg(),
    dipsKg: partial.dipsKg ?? emptyKg(),
    muscleupStatus: partial.muscleupStatus ?? emptyStatus(),
    pullupStatus: partial.pullupStatus ?? emptyStatus(),
    dipsStatus: partial.dipsStatus ?? emptyStatus(),
  };
};

// Fills in fields that a MeetState from an older OpenLifter lacks.
export const migrateMeet = (meet: MeetState): MeetState => {
  const filled: any = { ...meet };
  for (const [key, value] of Object.entries(meetDefaults)) {
    if (filled[key] === undefined) filled[key] = value;
  }
  return filled as MeetState;
};

// Migrates a whole GlobalState. Tolerates partial states, such as the one
// redux-persist rehydrates, by only touching the slices that are present.
export const migrateState = <T extends Partial<GlobalState>>(state: T): T => {
  if (state === null || typeof state !== "object") return state;

  const migrated: any = { ...state };
  if (state.meet) {
    migrated.meet = migrateMeet(state.meet);
  }
  if (state.lifting) {
    const lifting: any = { ...state.lifting };
    if (!Array.isArray(lifting.declarationClocks)) lifting.declarationClocks = [];
    if (!Array.isArray(lifting.judgmentHistory)) lifting.judgmentHistory = [];
    if (lifting.refereeInput === undefined) lifting.refereeInput = "off";
    if (lifting.refereeLights === undefined) lifting.refereeLights = null;
    migrated.lifting = lifting;
  }
  if (state.registration && Array.isArray(state.registration.entries)) {
    migrated.registration = {
      ...state.registration,
      entries: state.registration.entries.map(migrateEntry),
    };
  }
  return migrated as T;
};
