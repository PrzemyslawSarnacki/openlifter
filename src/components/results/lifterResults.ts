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

// Each lifter's final result, as the results page ranks it: used by the
// printed certificates and the share cards.

import { getFinalResults, Category } from "../../logic/divisionPlace";
import { getBest5LiftKg, getFinalEventTotalKg, hasEventTotal, entryHasLifted } from "../../logic/entry";
import { getPoints } from "../../logic/coefficients/coefficients";
import { getLiftsInEvent } from "../../logic/sport";
import { getCategoryTitle } from "./liftColumns";

import { Entry, Language, Lift } from "../../types/dataTypes";
import { MeetState } from "../../types/stateTypes";

export type LifterResult = {
  entry: Entry;
  category: Category;
  title: string; // The category, like "Men's 75kg Open MPDS".
  place: number | null; // Null for guests.
  totalKg: number;
  points: number;
  lifts: Array<{ lift: Lift; kg: number }>; // Best good lift of each, in order.
};

export const getLifterResults = (
  entries: ReadonlyArray<Entry>,
  meet: MeetState,
  language: Language,
): Array<LifterResult> => {
  const results: Array<LifterResult> = [];
  for (const { category, orderedEntries } of getFinalResults(entries, meet)) {
    const title = getCategoryTitle(meet, category, language);
    orderedEntries.forEach((entry, index) => {
      if (!entryHasLifted(entry) || !hasEventTotal(entry, category.event)) return;
      const totalKg = getFinalEventTotalKg(meet, entry, category.event);
      results.push({
        entry,
        category,
        title,
        place: entry.guest ? null : index + 1,
        totalKg,
        points: getPoints(meet.formula, entry, category.event, totalKg, meet.inKg),
        lifts: getLiftsInEvent(category.event).map((lift) => ({ lift, kg: Math.max(0, getBest5LiftKg(entry, lift)) })),
      });
    });
  }
  return results;
};

// The lifters who earned a certificate: the top three of each category.
export const getPodium = (results: ReadonlyArray<LifterResult>): Array<LifterResult> =>
  results.filter((r) => r.place !== null && r.place <= 3);
