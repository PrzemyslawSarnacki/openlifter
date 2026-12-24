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

// The per-lift columns of the results tables, shared by both results views.

import React from "react";

import { getBest5LiftKg, liftToStatusFieldName } from "../../logic/entry";
import { getLiftsForSport } from "../../logic/sport";
import { getString, localizeLift } from "../../logic/strings";
import { kg2lbs, displayWeight } from "../../logic/units";

import { Entry, Language, Lift, Sport } from "../../types/dataTypes";

const liftHeader = (lift: Lift, language: Language): string => {
  switch (lift) {
    case "S":
      return getString("flight-order.squat-column-header", language);
    case "B":
      return getString("flight-order.bench-column-header", language);
    case "D":
      return getString("flight-order.deadlift-column-header", language);
    default:
      return localizeLift(lift, language);
  }
};

// Header cells for the best result of each lift of the sport.
export const renderLiftHeaders = (sport: Sport, language: Language): Array<JSX.Element> => {
  return getLiftsForSport(sport).map((lift) => <th key={lift}>{liftHeader(lift, language)}</th>);
};

// Cells for the best result of each lift, including 4th attempts.
// A cell is empty unless the lift was made, which may be at bodyweight (0).
export const renderLiftCells = (entry: Entry, sport: Sport, inKg: boolean, language: Language): Array<JSX.Element> => {
  return getLiftsForSport(sport).map((lift) => {
    const anyGoodLift = entry[liftToStatusFieldName(lift)].includes(1);
    const bestKg = getBest5LiftKg(entry, lift);
    const best = inKg ? bestKg : kg2lbs(bestKg);
    return <td key={lift}>{anyGoodLift ? displayWeight(best, language) : ""}</td>;
  });
};

// Fills a results title template, leaving out equipment for sports without it.
export const fillTitleTemplate = (sport: Sport, title: string): string => {
  if (sport === "powerlifting") return title;
  return title.replace(/\s+/g, " ").trim();
};
