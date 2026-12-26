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

// Which lights a screen should show: the referees' own lights while they
// decide, then the decision for a few seconds after it is recorded. A lift
// judged by the scoring table's buttons shows as three lights of its colour,
// so the lights screen works without referees' phones or keypads too.

import { useEffect, useRef, useState } from "react";

import { liftToStatusFieldName } from "../../logic/entry";
import { getOverlayInfo } from "../../logic/overlay";
import { getAttemptKey, getVerdict } from "../../logic/referees";

import { Judgment, RefereeLights } from "../../types/dataTypes";
import { GlobalState } from "../../types/stateTypes";

// How long a recorded decision stays lit.
export const DECISION_SHOWN_MS = 5000;

// For each light: waiting, decided (colour still hidden), good or bad.
export type ShownLight = "waiting" | "decided" | "good" | "bad";

export type ShownLights = {
  lights: Array<ShownLight>;
  verdict: "good" | "bad" | null; // Once the decision is known.
  // While a recorded decision shows: the attempt it was on, as the lifting
  // order has already moved on to the next lifter.
  judged: Judgment | null;
};

const judgmentKey = (j: Judgment | undefined): string =>
  j === undefined ? "" : getAttemptKey(j.entryId, j.lift, j.attemptOneIndexed);

const fromLights = (lights: RefereeLights, complete: boolean): Array<ShownLight> =>
  lights.decisions.map((d) => (d === null ? "waiting" : complete ? d : "decided"));

export const useShownLights = (state: GlobalState): ShownLights => {
  const history = state.lifting.judgmentHistory ?? [];
  const lights = state.lifting.refereeLights ?? null;
  const info = getOverlayInfo(state);

  // The referees' lights once all three had decided, to show again after
  // the lift is recorded and the live lights are cleared.
  const lastComplete = useRef<RefereeLights | null>(null);
  if (lights !== null && getVerdict(lights, lights.attemptKey).complete) lastComplete.current = lights;

  const [flash, setFlash] = useState<{
    lights: Array<ShownLight>;
    good: boolean;
    judged: Judgment;
    untilMs: number;
  } | null>(null);
  const previous = useRef({ length: history.length, last: judgmentKey(history[history.length - 1]), hadMeet: false });

  const lastKey = judgmentKey(history[history.length - 1]);
  const hasMeet = state.registration.entries.length > 0;
  useEffect(() => {
    const before = previous.current;
    previous.current = { length: history.length, last: lastKey, hadMeet: hasMeet };
    // The first meet to arrive isn't a new decision.
    if (!before.hadMeet) return;
    if (history.length < before.length) {
      setFlash(null); // Undone.
      return;
    }
    if (lastKey === before.last || lastKey === "") return;
    const j = history[history.length - 1];
    const entry = state.registration.entries.find((e) => e.id === j.entryId);
    const status = entry === undefined ? 0 : entry[liftToStatusFieldName(j.lift)][j.attemptOneIndexed - 1];
    if (status === 0) return;
    const good = status === 1;
    const snapshot = lastComplete.current;
    const shown: Array<ShownLight> =
      snapshot !== null && snapshot.attemptKey === lastKey
        ? fromLights(snapshot, true)
        : [good ? "good" : "bad", good ? "good" : "bad", good ? "good" : "bad"];
    setFlash({ lights: shown, good, judged: j, untilMs: Date.now() + DECISION_SHOWN_MS });
  }, [lastKey, history.length, hasMeet]);

  useEffect(() => {
    if (flash === null) return;
    const timer = window.setTimeout(() => setFlash(null), Math.max(0, flash.untilMs - Date.now()));
    return () => window.clearTimeout(timer);
  }, [flash]);

  // The referees are deciding the attempt on the platform.
  if (info !== null && lights !== null && lights.attemptKey === info.attemptKey) {
    const complete = getVerdict(lights, lights.attemptKey).complete;
    if (complete || flash === null) {
      const verdict = complete ? (getVerdict(lights, lights.attemptKey).good ? "good" : "bad") : null;
      return { lights: fromLights(lights, complete), verdict, judged: null };
    }
  }
  if (flash !== null) return { lights: flash.lights, verdict: flash.good ? "good" : "bad", judged: flash.judged };
  return { lights: ["waiting", "waiting", "waiting"], verdict: null, judged: null };
};
