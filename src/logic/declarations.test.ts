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

import rootReducer from "../reducers/rootReducer";
import { setSport, updateMeet } from "../actions/meetSetupActions";
import { enterAttempt, markLift } from "../actions/liftingActions";
import { checkPhoneDeclaration, getNextDeclaration, readPhoneDeclaration } from "./declarations";
import { newDefaultEntry } from "./entry";
import { BODYWEIGHT_ATTEMPT_KG } from "./sport";

import { GlobalState } from "../types/stateTypes";

// Anna and Ben lift muscle-ups; Anna has had her first attempt judged, so
// Ben is on the platform for his first.
const makeState = (annaFirst: boolean): GlobalState => {
  let state: GlobalState = rootReducer(undefined, { type: "@@INIT" } as any);
  state = rootReducer(state, setSport("streetlifting"));
  state = rootReducer(state, updateMeet({ declarationTimerSeconds: 60, minAttemptIncreaseKg: 0 }));
  const entries = [
    { ...newDefaultEntry(0), name: "Anna", events: ["MPIS" as const], muscleupKg: [10, 0, 0, 0, 0] },
    { ...newDefaultEntry(1), name: "Ben", events: ["MPIS" as const], muscleupKg: [20, 0, 0, 0, 0] },
  ];
  state = { ...state, registration: { nextEntryId: 2, entries, lookup: { 0: 0, 1: 1 } } };
  return rootReducer(state, markLift(0, "M", 1, annaFirst));
};

const anna = (state: GlobalState) => state.registration.entries[0];
const now = () => Date.now();

describe("declarations from phones", () => {
  it("accepts a valid next attempt", () => {
    const state = makeState(true);
    const result = checkPhoneDeclaration(state, anna(state), { lift: "M", attempt: 2, typed: 12.5, at: now() }, now());
    expect(result).toEqual({ ok: true, storedKg: 12.5, needsApproval: false });
  });

  it("follows the same weight rules as the table", () => {
    const state = makeState(true);
    const check = (typed: number) =>
      checkPhoneDeclaration(state, anna(state), { lift: "M", attempt: 2, typed, at: now() }, now());
    expect(check(7.5)).toEqual({ ok: false, reason: "lifting.attempt-lower" });
    expect(check(10)).toEqual({ ok: false, reason: "lifting.attempt-already-made" });
    expect(check(12.3)).toEqual({ ok: false, reason: "lifting.attempt-odd-increment" });

    const strict = rootReducer(state, updateMeet({ minAttemptIncreaseKg: 2.5 }));
    expect(
      checkPhoneDeclaration(strict, anna(strict), { lift: "M", attempt: 2, typed: 11.25, at: now() }, now()),
    ).toEqual({ ok: false, reason: "lifting.attempt-below-min-increase" });
  });

  it("refuses attempts that can't be declared yet, or any more", () => {
    const state = makeState(true);
    const check = (lift: "M" | "P", attempt: number, s = state) =>
      checkPhoneDeclaration(s, s.registration.entries[0], { lift, attempt, typed: 30, at: now() }, now());
    expect(check("M", 1)).toEqual({ ok: false, reason: "declare.already-lifted" });
    expect(check("M", 3)).toEqual({ ok: false, reason: "declare.previous-first" });

    // Ben is on the platform for his first attempt.
    const ben = state.registration.entries[1];
    expect(checkPhoneDeclaration(state, ben, { lift: "M", attempt: 1, typed: 25, at: now() }, now())).toEqual({
      ok: false,
      reason: "declare.on-platform",
    });
  });

  it("sends weights between the usual steps to the table for approval", () => {
    const state = makeState(true);
    // Plates go up by 1.25 kg, so 11.5 kg is "chipped".
    const result = checkPhoneDeclaration(state, anna(state), { lift: "M", attempt: 2, typed: 11.5, at: now() }, now());
    expect(result).toEqual({ ok: true, storedKg: 11.5, needsApproval: true });
  });

  it("refuses once the declaration clock has run out", () => {
    const state = makeState(true);
    const later = now() + 61_000;
    expect(checkPhoneDeclaration(state, anna(state), { lift: "M", attempt: 2, typed: 12.5, at: later }, later)).toEqual(
      { ok: false, reason: "declare.too-late" },
    );
  });

  it("keeps a bodyweight attempt's marker", () => {
    let state = makeState(false);
    state = rootReducer(state, enterAttempt(0, "M", 1, BODYWEIGHT_ATTEMPT_KG));
    const result = checkPhoneDeclaration(state, anna(state), { lift: "M", attempt: 2, typed: 0, at: now() }, now());
    expect(result).toEqual({ ok: true, storedKg: BODYWEIGHT_ATTEMPT_KG, needsApproval: false });
  });

  it("suggests the next attempt: more after a good lift, the same after a miss", () => {
    const good = makeState(true);
    expect(getNextDeclaration(good, anna(good), now())).toMatchObject({
      lift: "M",
      attempt: 2,
      declared: false,
      suggested: 12.5,
      onPlatform: false,
    });
    expect(getNextDeclaration(good, anna(good), now())?.secondsLeft).toBeGreaterThan(55);

    const missed = makeState(false);
    expect(getNextDeclaration(missed, anna(missed), now())).toMatchObject({ attempt: 2, suggested: 10 });
  });

  it("reads only well-formed declarations", () => {
    expect(readPhoneDeclaration({ lift: "M", attempt: 2, typed: 12.5, at: 1 })).toEqual({
      lift: "M",
      attempt: 2,
      typed: 12.5,
      at: 1,
    });
    expect(readPhoneDeclaration({ lift: "X", attempt: 2, typed: 12.5, at: 1 })).toBeNull();
    expect(readPhoneDeclaration({ lift: "M", attempt: 1.5, typed: 12.5, at: 1 })).toBeNull();
    expect(readPhoneDeclaration("M 12.5")).toBeNull();
  });
});
