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
import { getLiftsForSport, getLiftsInEvent } from "../../logic/sport";
import { getString, localizeEquipment, localizeEvent, localizeLift, localizeWeightClassStr } from "../../logic/strings";
import { wtclsStrKg2Lbs } from "../../reducers/meetReducer";
import { Category } from "../../logic/divisionPlace";
import { MeetState } from "../../types/stateTypes";
import { checkExhausted } from "../../types/utils";
import { kg2lbs, displayWeight } from "../../logic/units";

import { Entry, Event, Language, Lift, Sex, Sport } from "../../types/dataTypes";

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

// The lifts with a column in a results table for the event. Streetlifting
// tables show only the event's lifts, so a PD table has Pull-up and Dips;
// powerlifting tables keep showing all three lifts, as they always have.
const getResultLifts = (sport: Sport, event: Event): ReadonlyArray<Lift> => {
  return sport === "powerlifting" ? getLiftsForSport(sport) : getLiftsInEvent(event);
};

// Header cells for the best result of each lift of the event.
export const renderLiftHeaders = (sport: Sport, event: Event, language: Language): Array<JSX.Element> => {
  return getResultLifts(sport, event).map((lift) => <th key={lift}>{liftHeader(lift, language)}</th>);
};

// Cells for the best result of each lift, including 4th attempts.
// A cell is empty unless the lift was made, which may be at bodyweight (0).
export const renderLiftCells = (
  entry: Entry,
  sport: Sport,
  event: Event,
  inKg: boolean,
  language: Language,
): Array<JSX.Element> => {
  return getResultLifts(sport, event).map((lift) => {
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

const sexLabel = (sex: Sex, language: Language): string => {
  switch (sex) {
    case "M":
      return getString("results.mens", language);
    case "F":
      return getString("results.womens", language);
    case "Mx":
      return getString("results.mxs", language);
    default:
      checkExhausted(sex);
      return "";
  }
};

// A category's title, like "Men's 75kg Open MPDS", as the results show it.
export const getCategoryTitle = (meet: MeetState, category: Category, language: Language): string => {
  // Streetlifting has no equipment categories.
  let eqpstr: string = meet.sport === "powerlifting" ? localizeEquipment(category.equipment, language) : "";
  if (meet.combineSleevesAndWraps && (category.equipment === "Sleeves" || category.equipment === "Wraps")) {
    eqpstr = getString("results.combined-sleeves-wraps", language);
  } else if (
    meet.combineSingleAndMulti &&
    (category.equipment === "Single-ply" || category.equipment === "Multi-ply")
  ) {
    eqpstr = getString("results.combined-single-multi", language);
  }

  const units = meet.inKg
    ? getString("results.spoken-unit-kilo", language)
    : getString("results.spoken-unit-pound", language);

  // Convert the category.weightClassStr to pounds.
  let wtcls = localizeWeightClassStr(category.weightClassStr, language);
  if (category.weightClassStr !== "" && !meet.inKg) {
    wtcls = wtclsStrKg2Lbs(category.weightClassStr);
  }

  const template = getString("results.division-template", language);
  return fillTitleTemplate(
    meet.sport,
    template
      .replace("{sex}", sexLabel(category.sex, language))
      .replace("{weightClass}", wtcls)
      .replace("{spokenUnits}", category.weightClassStr !== "" ? units : "")
      .replace("{equipment}", eqpstr)
      .replace("{division}", category.division)
      .replace("{event}", localizeEvent(category.event, language)),
  );
};
