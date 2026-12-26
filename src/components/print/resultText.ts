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

// A lifter's result in words, like "Total 310 kg · Muscle-up +40 · Pull-up +80".

import { LifterResult } from "../results/lifterResults";
import { isBeltLift } from "../../logic/sport";
import { getString, localizeLift } from "../../logic/strings";
import { displayPoints, displayWeight, kg2lbs } from "../../logic/units";

import { Language } from "../../types/dataTypes";
import { MeetState } from "../../types/stateTypes";

export const weightText = (meet: MeetState, kg: number, language: Language): string =>
  displayWeight(meet.inKg ? kg : kg2lbs(kg), language) + (meet.inKg ? " kg" : " lb");

export const describeLifts = (meet: MeetState, r: LifterResult, language: Language): Array<string> =>
  r.lifts.map(
    ({ lift, kg }) =>
      `${localizeLift(lift, language)} ${isBeltLift(lift) ? "+" : ""}${displayWeight(
        meet.inKg ? kg : kg2lbs(kg),
        language,
      )}`,
  );

export const describeResult = (meet: MeetState, r: LifterResult, language: Language): string => {
  const parts = [`${getString("overlay.total", language)} ${weightText(meet, r.totalKg, language)}`];
  if (r.lifts.length > 1) parts.push(...describeLifts(meet, r, language));
  if (r.points > 0) parts.push(`${displayPoints(r.points, language)} ${getString("print.points", language)}`);
  return parts.join(" · ");
};
