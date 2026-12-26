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

// Attempts declared by lifters from their phones, through the live relay.
// A declaration goes in by itself when it follows the meet's rules, the same
// ones the table's attempt cells check; otherwise the phone is told why.

import { checkAttemptWeight } from "./attemptCheck";
import { liftToAttemptFieldName, liftToStatusFieldName } from "./entry";
import { getOverlayInfo } from "./overlay";
import { getFineStep } from "./quickAttempts";
import { getAttemptKey } from "./referees";
import { attemptKg, getLiftsOfEvents, getMeetLifts, isAttemptDeclared, toStoredAttemptKg } from "./sport";
import { kg2lbs, lbs2kg } from "./units";

import { DeclarationClock, Entry, Lift, TranslationId } from "../types/dataTypes";
import { GlobalState } from "../types/stateTypes";
import { getLastTakenAttempt, isAttemptDeclined, isAttemptFinished } from "./declines";

// What a phone sends.
export type PhoneDeclaration = {
  lift: Lift;
  attempt: number; // One-indexed.
  typed: number; // In the meet's unit. 0 is a bodyweight attempt on lifts that allow one.
  at: number; // When it was sent, as from Date.now().
  decline?: boolean; // The lifter passes this attempt instead; typed is then ignored.
};

export const readPhoneDeclaration = (x: unknown): PhoneDeclaration | null => {
  if (x === null || typeof x !== "object") return null;
  const d = x as { [key: string]: unknown };
  const lifts: Array<unknown> = ["S", "B", "D", "M", "P", "I"];
  if (!lifts.includes(d.lift) || typeof d.attempt !== "number" || typeof d.typed !== "number") return null;
  if (!Number.isInteger(d.attempt) || !isFinite(d.typed) || typeof d.at !== "number") return null;
  const declaration: PhoneDeclaration = { lift: d.lift as Lift, attempt: d.attempt, typed: d.typed, at: d.at };
  return d.decline === true ? { ...declaration, decline: true } : declaration;
};

// What the scoring computer answers, published with the meet.
export type DeclarationReply = {
  at: number; // The declaration's own time, so the phone knows which one this answers.
  ok: boolean;
  reason: TranslationId | ""; // "declare.waiting-approval" while the table decides.
};

// The lifts this lifter takes, in lifting order.
export const getLifterLifts = (state: GlobalState, entry: Entry): Array<Lift> =>
  entry.events.length > 0 ? getLiftsOfEvents(state.meet.sport, entry.events) : getMeetLifts(state.meet);

const findClock = (state: GlobalState, entryId: number, lift: Lift, attempt: number): DeclarationClock | undefined =>
  (state.lifting.declarationClocks ?? []).find(
    (c) => c.entryId === entryId && c.lift === lift && c.attemptOneIndexed === attempt,
  );

// Seconds left on the declaration clock for this attempt, or null if none runs.
export const getClockSecondsLeft = (
  state: GlobalState,
  entry: Entry,
  lift: Lift,
  attempt: number,
  nowMs: number,
): number | null => {
  const limit = state.meet.declarationTimerSeconds;
  const clock = findClock(state, entry.id, lift, attempt);
  if (!limit || limit <= 0 || clock === undefined || attempt < 2) return null;
  // The clock is for the attempt after a judged one; a reset one doesn't count.
  if (entry[liftToStatusFieldName(lift)][attempt - 2] === 0) return null;
  return clock.timedOut ? 0 : limit - Math.floor((nowMs - clock.startedMs) / 1000);
};

const isOnPlatform = (state: GlobalState, entryId: number, lift: Lift, attempt: number): boolean =>
  getOverlayInfo(state)?.attemptKey === getAttemptKey(entryId, lift, attempt);

// A weight between the usual steps ("chipped", like 31.5 kg when plates go
// up by 1.25) waits for the table's approval instead of going in by itself.
export type Acceptance =
  | { ok: true; storedKg: number; needsApproval: boolean; decline?: boolean }
  | { ok: false; reason: TranslationId };

export const checkPhoneDeclaration = (
  state: GlobalState,
  entry: Entry,
  d: PhoneDeclaration,
  nowMs: number,
  // When the table approves a request, the clock was already checked on arrival.
  ignoreClock = false,
): Acceptance => {
  const fail = (reason: TranslationId): Acceptance => ({ ok: false, reason });
  if (!getLifterLifts(state, entry).includes(d.lift) || d.attempt < 1 || d.attempt > 3) {
    return fail("lifting.attempt-not-a-weight");
  }
  const statuses = entry[liftToStatusFieldName(d.lift)];
  if (statuses[d.attempt - 1] !== 0) return fail("declare.already-lifted");
  if (d.attempt > 1 && !isAttemptFinished(entry, d.lift, d.attempt - 1)) return fail("declare.previous-first");
  if (isOnPlatform(state, entry.id, d.lift, d.attempt)) return fail("declare.on-platform");

  // Passing needs no weight and no time left: a lifter may always pass,
  // until called to the platform.
  if (d.decline) return { ok: true, storedKg: 0, needsApproval: false, decline: true };

  const secondsLeft = getClockSecondsLeft(state, entry, d.lift, d.attempt, nowMs);
  if (!ignoreClock && secondsLeft !== null && secondsLeft <= 0) return fail("declare.too-late");

  const { inKg, sport, minAttemptIncreaseKg } = state.meet;
  const problem = checkAttemptWeight(entry, d.lift, d.attempt, d.typed, inKg, sport, minAttemptIncreaseKg ?? 0);
  if (problem !== null) return fail(problem.id);

  const step = getFineStep(state.meet);
  const chipped = Math.abs(d.typed / step - Math.round(d.typed / step)) > 1e-6;
  return { ok: true, storedKg: toStoredAttemptKg(d.lift, inKg ? d.typed : lbs2kg(d.typed)), needsApproval: chipped };
};

// The attempt a lifter can declare next, for their phone.
export type NextDeclaration = {
  lift: Lift;
  attempt: number;
  declared: boolean; // Whether a weight is already in.
  suggested: number; // In the meet's unit: what is in, or the usual next weight.
  secondsLeft: number | null; // On the declaration clock.
  onPlatform: boolean;
};

const roundTo = (value: number, step: number): number => Math.round(value / step) * step;

export const getNextDeclaration = (state: GlobalState, entry: Entry, nowMs: number): NextDeclaration | null => {
  const inKg = state.meet.inKg;
  const toTyped = (kg: number): number => (inKg ? kg : roundTo(kg2lbs(kg), 0.5));

  for (const lift of getLifterLifts(state, entry)) {
    const weights = entry[liftToAttemptFieldName(lift)];
    const statuses = entry[liftToStatusFieldName(lift)];
    // Declined attempts are done with, like judged ones.
    const index = [0, 1, 2].find((i) => statuses[i] === 0 && !isAttemptDeclined(entry, lift, i + 1));
    if (index === undefined) continue;

    const attempt = index + 1;
    const declared = isAttemptDeclared(weights[index]);
    let suggestedKg = attemptKg(weights[index]);
    const last = getLastTakenAttempt(entry, lift, attempt);
    if (!declared && last !== null) {
      const previousKg = attemptKg(last.storedKg);
      const increaseKg = state.meet.declarationIncreaseKg ?? 2.5;
      suggestedKg = last.status === 1 ? previousKg + increaseKg : previousKg;
    }
    return {
      lift,
      attempt,
      declared,
      suggested: toTyped(suggestedKg),
      secondsLeft: getClockSecondsLeft(state, entry, lift, attempt, nowMs),
      onPlatform: isOnPlatform(state, entry.id, lift, attempt),
    };
  }
  return null;
};
