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

// What the stream overlay shows: the lifter on the platform, their attempt,
// the weight, and how they stand. Kept apart from the view so it can be tested.

import { getProjectedResults } from "./divisionPlace";
import { getBest5LiftKg, hasGoodLift, liftToAttemptFieldName, liftToStatusFieldName } from "./entry";
import { getLiftingOrder } from "./liftingOrder";
import { attemptKg, getLiftsInEvent, isAttemptDeclared, isBeltLift, isBodyweightAttempt } from "./sport";
import { getString, localizeEvent, localizeLift } from "./strings";
import { displayWeight, kg2lbs } from "./units";
import { getWeightClassStr } from "../reducers/meetReducer";
import { describeRecordAttempts, getRecordAttempts } from "./records";
import { getAttemptKey } from "./referees";

import { Entry, Judgment, Lift, LiftStatus } from "../types/dataTypes";
import { GlobalState, MeetState } from "../types/stateTypes";

export type OverlayAttempt = {
  text: string; // Like "+20", "BW" or "" when not declared.
  status: LiftStatus; // 1 good, -1 missed, 0 not yet judged.
  isCurrent: boolean;
};

export type OverlayInfo = {
  name: string;
  details: string; // Like "M · 75 kg · MPDS · Open".
  liftLine: string; // Like "Muscle-up · Attempt 2".
  weight: string; // Like "+22.5 kg", "BW" or "180 kg".
  attempts: Array<OverlayAttempt>;
  total: string; // The total of good lifts so far, or "".
  place: number | null; // Projected place in their category, if placed.
  next: { name: string; weight: string } | null;
  record: string; // The records a good lift would break, or "".
  attemptKey: string; // Names the attempt, to match referee lights to it.
};

// Reads the session that redux-persist saved: an object of JSON strings, one
// per slice of state. Returns null if it can't be read.
export const readPersistedState = (raw: string | null): Partial<GlobalState> | null => {
  if (raw === null) return null;
  try {
    const outer = JSON.parse(raw);
    if (typeof outer !== "object" || outer === null) return null;
    const state: { [key: string]: unknown } = {};
    for (const key of Object.keys(outer)) {
      if (key === "_persist") continue;
      state[key] = JSON.parse(outer[key]);
    }
    return state as Partial<GlobalState>;
  } catch (e) {
    return null;
  }
};

const units = (meet: MeetState): string => (meet.inKg ? "kg" : "lb");

const shownWeight = (meet: MeetState, kg: number): number => (meet.inKg ? kg : kg2lbs(kg));

// A declared attempt as the audience reads it: belt lifts show the added
// weight with a plus, and a bodyweight attempt shows as "BW".
const attemptText = (state: GlobalState, lift: Lift, storedKg: number, withUnits: boolean): string => {
  if (!isAttemptDeclared(storedKg)) return "";
  if (isBodyweightAttempt(storedKg)) return getString("overlay.bodyweight", state.language);
  const number = displayWeight(shownWeight(state.meet, attemptKg(storedKg)), state.language);
  const sign = isBeltLift(lift) ? "+" : "";
  return sign + number + (withUnits ? " " + units(state.meet) : "");
};

const classesFor = (meet: MeetState, entry: Entry): ReadonlyArray<number> => {
  switch (entry.sex) {
    case "M":
      return meet.weightClassesKgMen;
    case "F":
      return meet.weightClassesKgWomen;
    default:
      return meet.weightClassesKgMx;
  }
};

const getDetails = (state: GlobalState, entry: Entry): string => {
  const parts: Array<string> = [];
  const weightClass = getWeightClassStr(classesFor(state.meet, entry), entry.bodyweightKg, state.language);
  if (weightClass !== "") parts.push(`${weightClass} ${units(state.meet)}`);
  if (entry.events.length > 0) parts.push(localizeEvent(entry.events[0], state.language));
  if (entry.divisions.length > 0) parts.push(entry.divisions[0]);
  if (entry.country !== "") parts.push(entry.country);
  return parts.join(" · ");
};

// The total of the lifter's best good lifts so far, in their first event.
const getRunningTotal = (state: GlobalState, entry: Entry): string => {
  if (entry.events.length === 0) return "";
  const lifts = getLiftsInEvent(entry.events[0]).filter((lift) => hasGoodLift(entry, lift));
  if (lifts.length === 0) return "";
  const totalKg = lifts.reduce((sum, lift) => sum + Math.max(0, getBest5LiftKg(entry, lift)), 0);
  return displayWeight(shownWeight(state.meet, totalKg), state.language) + " " + units(state.meet);
};

// The lifter's projected place in their first event and division.
const getPlace = (state: GlobalState, entry: Entry): number | null => {
  if (entry.guest || entry.events.length === 0) return null;
  const event = entry.events[0];
  const division = entry.divisions.length > 0 ? entry.divisions[0] : "";
  for (const { category, orderedEntries } of getProjectedResults(state.registration.entries, state.meet)) {
    if (category.event !== event || (division !== "" && category.division !== division)) continue;
    const ranked = orderedEntries.filter((e) => !e.guest);
    const index = ranked.findIndex((e) => e.id === entry.id);
    if (index !== -1) return index + 1;
  }
  return null;
};

// Everything the overlay shows, or null when no one is up. Given a decision
// just made, it shows that attempt instead, with whoever is up as next.
export const getOverlayInfo = (state: GlobalState, judged: Judgment | null = null): OverlayInfo | null => {
  const { lifting, meet, language } = state;
  const entriesInFlight = state.registration.entries.filter(
    (e) => e.day === lifting.day && e.platform === lifting.platform && e.flight === lifting.flight,
  );
  const order = getLiftingOrder(entriesInFlight, lifting);
  const focusId = judged !== null ? judged.entryId : order.currentEntryId;
  const attemptOneIndexed = judged !== null ? judged.attemptOneIndexed : order.attemptOneIndexed;
  const entry = state.registration.entries.find((e) => e.id === focusId);
  if (entry === undefined) return null;

  const lift = judged !== null ? judged.lift : lifting.lift;
  const weights = entry[liftToAttemptFieldName(lift)];
  const statuses = entry[liftToStatusFieldName(lift)];
  const attemptIndex = attemptOneIndexed - 1;

  // Three attempts, plus any declared 4th or 5th.
  const attempts: Array<OverlayAttempt> = [];
  for (let i = 0; i < weights.length; i++) {
    if (i >= 3 && !isAttemptDeclared(weights[i])) break;
    attempts.push({
      text: attemptText(state, lift, weights[i], false),
      status: statuses[i],
      isCurrent: i === attemptIndex,
    });
  }

  let next: OverlayInfo["next"] = null;
  // After a decision, whoever is up now comes next.
  const nextId = judged !== null ? order.currentEntryId : order.nextEntryId;
  const nextAttempt = judged !== null ? order.attemptOneIndexed : order.nextAttemptOneIndexed;
  const nextEntry = entriesInFlight.find((e) => e.id === nextId);
  if (nextEntry !== undefined && nextAttempt !== null) {
    const nextKg = nextEntry[liftToAttemptFieldName(lifting.lift)][nextAttempt - 1];
    next = { name: nextEntry.name, weight: attemptText(state, lifting.lift, nextKg, true) };
  }

  return {
    name: entry.name,
    details: getDetails(state, entry),
    liftLine: getString("overlay.lift-attempt", language)
      .replace("{lift}", localizeLift(lift, language))
      .replace("{attempt}", String(attemptOneIndexed)),
    weight: attemptText(state, lift, weights[attemptIndex], true),
    attempts,
    total: getRunningTotal(state, entry),
    place: getPlace(state, entry),
    next,
    attemptKey: getAttemptKey(entry.id, lift, attemptOneIndexed),
    record: describeRecordAttempts(meet, getRecordAttempts(meet, entry, lift, attemptOneIndexed), lift, language),
  };
};

export type UpcomingLifter = {
  name: string;
  details: string;
  liftLine: string; // Like "Muscle-up · Attempt 2".
  weight: string;
};

const upcoming = (state: GlobalState, entry: Entry, attemptOneIndexed: number): UpcomingLifter => {
  const lift = state.lifting.lift;
  return {
    name: entry.name,
    details: getDetails(state, entry),
    liftLine: getString("overlay.lift-attempt", state.language)
      .replace("{lift}", localizeLift(lift, state.language))
      .replace("{attempt}", String(attemptOneIndexed)),
    weight: attemptText(state, lift, entry[liftToAttemptFieldName(lift)][attemptOneIndexed - 1], true),
  };
};

// The lifter on the platform, on deck and in the hole, for the warm-up room.
// The one in the hole comes from the lifting order as it will be once the
// current lifter has lifted, so it follows the same rules as the Lifting page.
export const getUpcomingLifters = (state: GlobalState): Array<UpcomingLifter> => {
  const { lifting } = state;
  const inFlight = (entries: ReadonlyArray<Entry>) =>
    entries.filter((e) => e.day === lifting.day && e.platform === lifting.platform && e.flight === lifting.flight);

  const entries = inFlight(state.registration.entries);
  const now = getLiftingOrder(entries, lifting);
  const current = entries.find((e) => e.id === now.currentEntryId);
  if (current === undefined) return [];

  const result = [upcoming(state, current, now.attemptOneIndexed)];
  const onDeck = entries.find((e) => e.id === now.nextEntryId);
  if (onDeck === undefined || now.nextAttemptOneIndexed === null) return result;
  result.push(upcoming(state, onDeck, now.nextAttemptOneIndexed));

  // Pretend the current lifter has lifted, and ask who comes after on deck.
  const statusField = liftToStatusFieldName(lifting.lift);
  const afterCurrent = entries.map((e) => {
    if (e.id !== current.id) return e;
    const statuses = e[statusField].slice();
    statuses[now.attemptOneIndexed - 1] = 1;
    return { ...e, [statusField]: statuses };
  });
  const later = getLiftingOrder(afterCurrent, { ...lifting, overrideAttempt: null, overrideEntryId: null });
  const inTheHole = afterCurrent.find((e) => e.id === later.nextEntryId);
  if (inTheHole !== undefined && later.nextAttemptOneIndexed !== null) {
    result.push(upcoming(state, inTheHole, later.nextAttemptOneIndexed));
  }
  return result;
};

export type StandingRow = {
  place: number | null; // Null for a guest, or someone without a total yet.
  name: string;
  total: string;
  isCurrent: boolean;
};

export type Standings = {
  title: string; // Like "M · 75 kg · MPDS · Open".
  rows: Array<StandingRow>;
};

// How the category of the lifter on the platform stands so far, best first,
// for the spectators' screen.
// Given a decision just made, the standings are those of that lifter.
export const getCurrentStandings = (state: GlobalState, judged: Judgment | null = null): Standings | null => {
  const { lifting } = state;
  const entriesInFlight = state.registration.entries.filter(
    (e) => e.day === lifting.day && e.platform === lifting.platform && e.flight === lifting.flight,
  );
  const order = getLiftingOrder(entriesInFlight, lifting);
  const focusId = judged !== null ? judged.entryId : order.currentEntryId;
  const entry = state.registration.entries.find((e) => e.id === focusId);
  if (entry === undefined || entry.events.length === 0) return null;
  const event = entry.events[0];
  const division = entry.divisions.length > 0 ? entry.divisions[0] : "";
  for (const { category, orderedEntries } of getProjectedResults(state.registration.entries, state.meet)) {
    if (category.event !== event || (division !== "" && category.division !== division)) continue;
    if (!orderedEntries.some((e) => e.id === entry.id)) continue;
    let place = 0;
    const rows = orderedEntries.map((e) => {
      const total = getRunningTotal(state, e);
      const placed = !e.guest && total !== "";
      if (placed) place++;
      return { place: placed ? place : null, name: e.name, total, isCurrent: e.id === entry.id };
    });
    return { title: getDetails(state, entry), rows };
  }
  return null;
};
