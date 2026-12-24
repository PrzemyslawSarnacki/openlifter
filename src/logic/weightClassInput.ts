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

// Reads weight classes as people write them.
//
// A class is stored as its upper limit, and lifters above the last limit form
// the open class. So "-75", "75" and "75kg" all mean the class up to 75, and
// "+85" or "85+" names the open class above 85, which needs the limit 85.
// Several classes can be typed at once: "-75 -85 +85" or "-75; -85; +85".

import { string2number } from "./units";

// Parses one class, like "-75", "+85", "85+" or "72,5kg", into its limit.
// Returns null for anything that isn't a positive number.
export const parseWeightClass = (text: string): number | null => {
  let s = text.trim().toLowerCase();
  s = s.replace(/\s*(kg|kgs|lb|lbs)$/, "");

  // Leading minus signs, of any dash, mean "up to".
  s = s.replace(/^[-\u2212\u2013\u2014]/, "");
  // A plus on either side names the open class above the limit.
  s = s.replace(/^\+/, "").replace(/\+$/, "");
  s = s.trim();

  if (s === "" || !/^[0-9]+([.,][0-9]+)?$/.test(s)) return null;
  const limit = string2number(s);
  if (!isFinite(limit) || limit <= 0) return null;
  return limit;
};

// Parses text holding one or more classes. Classes are separated by spaces,
// semicolons, or a comma followed by a space ("72,5" stays one class).
// Returns null if any part isn't a class, so typos are never half-applied.
export const parseWeightClasses = (text: string): Array<number> | null => {
  const parts = text
    .split(/;|,\s+|\s+(?=[-\u2212\u2013\u2014+0-9])/)
    .map((p) => p.trim())
    .filter((p) => p !== "");
  if (parts.length === 0) return null;

  const limits: Array<number> = [];
  for (const part of parts) {
    const limit = parseWeightClass(part);
    if (limit === null) return null;
    limits.push(limit);
  }
  return limits;
};
