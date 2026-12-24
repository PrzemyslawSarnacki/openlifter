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

import { parseWeightClass, parseWeightClasses } from "./weightClassInput";
import { getWeightClassStr } from "../reducers/meetReducer";

describe("parseWeightClass", () => {
  it("reads the ways people write a class", () => {
    expect(parseWeightClass("75")).toEqual(75);
    expect(parseWeightClass("-75")).toEqual(75);
    expect(parseWeightClass("\u221275")).toEqual(75); // Unicode minus.
    expect(parseWeightClass("–75")).toEqual(75); // En dash.
    expect(parseWeightClass("+85")).toEqual(85);
    expect(parseWeightClass("85+")).toEqual(85);
    expect(parseWeightClass("-75kg")).toEqual(75);
    expect(parseWeightClass("75 kg")).toEqual(75);
    expect(parseWeightClass("72,5")).toEqual(72.5);
    expect(parseWeightClass("72.5")).toEqual(72.5);
  });

  it("rejects anything that isn't a positive limit", () => {
    expect(parseWeightClass("")).toBeNull();
    expect(parseWeightClass("open")).toBeNull();
    expect(parseWeightClass("0")).toBeNull();
    expect(parseWeightClass("--75")).toBeNull();
    expect(parseWeightClass("7 5")).toBeNull();
  });
});

describe("parseWeightClasses", () => {
  it("reads several classes at once", () => {
    expect(parseWeightClasses("-75 -85 +85")).toEqual([75, 85, 85]);
    expect(parseWeightClasses("-75; -85; +85")).toEqual([75, 85, 85]);
    expect(parseWeightClasses("75, 85")).toEqual([75, 85]);
    expect(parseWeightClasses("72,5")).toEqual([72.5]);
  });

  it("rejects the whole input if any part is unreadable", () => {
    expect(parseWeightClasses("-75 heavy")).toBeNull();
    expect(parseWeightClasses("   ")).toBeNull();
  });

  it("gives classes that place lifters as written", () => {
    const classes = [75, 85];
    expect(getWeightClassStr(classes, 70)).toEqual("75");
    expect(getWeightClassStr(classes, 85)).toEqual("85");
    expect(getWeightClassStr(classes, 90)).toEqual("85+");
    // No classes: everyone is in one open category.
    expect(getWeightClassStr([], 90)).toEqual("");
  });
});
