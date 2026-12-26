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

// Referee lights: three referees each decide an attempt, and the majority
// decides it. Decisions come from keypads on the scoring computer or from the
// referees' phones through the optional relay.

import { Lift, RefereeDecision, RefereeLights } from "../types/dataTypes";

// Names one attempt, so decisions on an earlier one can't count for it.
export const getAttemptKey = (entryId: number, lift: Lift, attemptOneIndexed: number): string =>
  `${entryId}-${lift}-${attemptOneIndexed}`;

export type Verdict = { complete: boolean; good: boolean; goodCount: number };

// Whether all three have decided, and what the majority says.
export const getVerdict = (lights: RefereeLights | null, attemptKey: string): Verdict => {
  if (lights === null || lights.attemptKey !== attemptKey) return { complete: false, good: false, goodCount: 0 };
  const goodCount = lights.decisions.filter((d) => d === "good").length;
  const complete = lights.decisions.length === 3 && lights.decisions.every((d) => d !== null);
  return { complete, good: goodCount >= 2, goodCount };
};

// Keys for three referee keypads, or one numeric keypad shared in columns:
// left 1 good / 2 no lift, center 4 / 5, right 7 / 8. Many wired referee
// boxes can be set to send these keys.
export const KEYBOARD_DECISIONS: { [key: string]: [number, RefereeDecision] } = {
  "1": [0, "good"],
  "2": [0, "bad"],
  "4": [1, "good"],
  "5": [1, "bad"],
  "7": [2, "good"],
  "8": [2, "bad"],
};

// How long the lights show before the decision is recorded.
// The keypad decision of a key press. Keypads with Num Lock off send other
// keys, like "End" for 1, so the physical key counts too.
export const getKeyboardDecision = (key: string, code: string): [number, RefereeDecision] | undefined =>
  KEYBOARD_DECISIONS[key] ?? KEYBOARD_DECISIONS[code.replace(/^(Numpad|Digit)/, "")];

export const LIGHTS_SHOWN_MS = 3000;
