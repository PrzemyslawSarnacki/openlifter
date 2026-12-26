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

import { declineAttempt, enterAttempt, markLift } from "../actions/liftingActions";
import { setSport, updateMeet } from "../actions/meetSetupActions";
import rootReducer from "../reducers/rootReducer";
import { GlobalState } from "../types/stateTypes";
import { getTimedOutDeclarations } from "./declarationClock";
import { checkPhoneDeclaration, getNextDeclaration, readPhoneDeclaration } from "./declarations";
import { isAttemptDeclined } from "./declines";
import { getFinalEventTotalKg, newDefaultEntry } from "./entry";
import { getLiftingOrder } from "./liftingOrder";
import { getQuickAttempts } from "./quickAttempts";
import { getKeyboardDecision } from "./referees";

// Anna and Ben lift muscle-ups, and both made their first attempt.
const makeState = (): GlobalState => {
  let state: GlobalState = rootReducer(undefined, { type: "@@INIT" } as never);
  state = rootReducer(state, setSport("streetlifting"));
  state = rootReducer(state, updateMeet({ declarationTimerSeconds: 60 }));
  const entries = [
    { ...newDefaultEntry(0), name: "Anna", events: ["MPIS" as const], muscleupKg: [10, 0, 0, 0, 0] },
    { ...newDefaultEntry(1), name: "Ben", events: ["MPIS" as const], muscleupKg: [20, 0, 0, 0, 0] },
  ];
  state = { ...state, registration: { nextEntryId: 2, entries, lookup: { 0: 0, 1: 1 } } };
  state = rootReducer(state, { ...markLift(0, "M", 1, true), atMs: 0 });
  return rootReducer(state, { ...markLift(1, "M", 1, true), atMs: 0 });
};
const anna = (state: GlobalState) => state.registration.entries[0];

describe("declining an attempt", () => {
  it("leaves no weight, and lifting goes on without it", () => {
    let state = rootReducer(makeState(), enterAttempt(0, "M", 2, 12.5));
    state = rootReducer(state, enterAttempt(1, "M", 2, 22.5));
    state = rootReducer(state, declineAttempt(0, "M", 2));
    expect(anna(state).muscleupKg[1]).toEqual(0);
    expect(isAttemptDeclined(anna(state), "M", 2)).toBe(true);
    const order = getLiftingOrder([...state.registration.entries], state.lifting);
    expect(order.currentEntryId).toEqual(1);
    // The total still counts the attempts taken.
    expect(getFinalEventTotalKg(state.meet, anna(state), "M")).toEqual(10);
  });

  it("stops the declaration clock from setting a weight for it", () => {
    const state = rootReducer(makeState(), declineAttempt(0, "M", 2));
    const timedOut = getTimedOutDeclarations(state, 10 * 60 * 1000).map((d) => d.entryId);
    expect(timedOut).toEqual([1]);
  });

  it("moves the phone on to the next attempt, from the last weight taken", () => {
    const state = rootReducer(makeState(), declineAttempt(0, "M", 2));
    const next = getNextDeclaration(state, anna(state), Date.now());
    expect(next).toMatchObject({ lift: "M", attempt: 3, declared: false });
    expect(getQuickAttempts(state.meet, anna(state), "M", 3).map((q) => q.value)).toEqual([11.25, 12.5, 15]);
    // The third attempt may be declared, though the second wasn't taken.
    expect(
      checkPhoneDeclaration(state, anna(state), { lift: "M", attempt: 3, typed: 12.5, at: Date.now() }, Date.now()),
    ).toMatchObject({ ok: true, storedKg: 12.5 });
  });

  it("is undone by entering a weight for that attempt", () => {
    let state = rootReducer(makeState(), declineAttempt(0, "M", 2));
    state = rootReducer(state, enterAttempt(0, "M", 2, 12.5));
    expect(isAttemptDeclined(anna(state), "M", 2)).toBe(false);
    expect(anna(state).muscleupKg[1]).toEqual(12.5);
  });

  it("can't decline an attempt already judged", () => {
    const state = rootReducer(makeState(), declineAttempt(0, "M", 1));
    expect(anna(state).muscleupKg[0]).toEqual(10);
    expect(isAttemptDeclined(anna(state), "M", 1)).toBe(false);
  });

  it("comes from phones as a declaration that declines", () => {
    const d = readPhoneDeclaration({ lift: "M", attempt: 2, typed: 0, at: 1, decline: true });
    expect(d).toMatchObject({ decline: true });
    const state = makeState();
    expect(checkPhoneDeclaration(state, anna(state), { ...d!, at: Date.now() }, Date.now())).toEqual({
      ok: true,
      storedKg: 0,
      needsApproval: false,
      decline: true,
    });
  });
});

describe("referee keypads", () => {
  it("read the number keys, and the keypad with Num Lock off", () => {
    expect(getKeyboardDecision("1", "Digit1")).toEqual([0, "good"]);
    expect(getKeyboardDecision("End", "Numpad1")).toEqual([0, "good"]);
    expect(getKeyboardDecision("ArrowDown", "Numpad2")).toEqual([0, "bad"]);
    expect(getKeyboardDecision("8", "Numpad8")).toEqual([2, "bad"]);
    expect(getKeyboardDecision("3", "Digit3")).toBeUndefined();
  });
});
