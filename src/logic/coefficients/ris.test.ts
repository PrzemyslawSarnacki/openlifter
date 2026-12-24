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

import { ris, RisEdition } from "./ris";
import { Sex } from "../../types/dataTypes";

// [edition, sex, bodyweightKg, totalKg, published RIS]
type Sample = [RisEdition, Sex, number, number, number];

// Final Rep Worlds 2023, scored with the 2024 edition, as published.
// Same reference values as OpenStreetlifting's ris.rs tests.
const WORLDS_2023: Array<Sample> = [
  [2024, "M", 91.7, 586.5, 113.43],
  [2024, "M", 85.6, 557.25, 110.79],
  [2024, "M", 73.0, 494.0, 109.9],
  [2024, "M", 93.0, 570.0, 109.77],
  [2024, "M", 66.0, 442.75, 108.08],
  [2024, "M", 106.9, 572.5, 107.63],
  [2024, "M", 98.0, 562.5, 106.99],
  [2024, "M", 79.6, 513.75, 106.65],
  [2024, "M", 86.3, 532.5, 105.46],
  [2024, "M", 113.2, 562.5, 105.34],
  [2024, "M", 87.1, 532.75, 105.06],
  [2024, "M", 72.7, 470.0, 104.94],
  [2024, "M", 72.5, 467.5, 104.64],
  [2024, "M", 93.9, 541.5, 104.0],
  [2024, "M", 93.0, 540.0, 103.99],
  [2024, "F", 62.3, 257.5, 108.28],
  [2024, "F", 56.0, 245.0, 108.09],
  [2024, "F", 67.6, 260.0, 108.05],
  [2024, "F", 53.7, 230.5, 105.08],
  [2024, "F", 56.6, 237.5, 104.03],
  [2024, "F", 65.9, 248.75, 103.62],
  [2024, "F", 62.2, 245.0, 103.07],
  [2024, "F", 54.7, 228.75, 102.7],
  [2024, "F", 62.7, 242.5, 101.82],
];

// Reported scores from the OpenStreetlifting archive.
const ARCHIVE: Array<Sample> = [
  [2025, "F", 56.2, 190, 80.4],
  [2025, "M", 61.9, 255, 63.41],
  [2025, "M", 65.5, 237.5, 56.33],
  [2025, "M", 65.8, 255, 60.23],
  [2026, "F", 49.25, 167.5, 74.68],
  [2026, "F", 50.15, 220, 95.61],
];

describe("ris", () => {
  it("reproduces published Worlds 2023 scores", () => {
    for (const [edition, sex, bw, total, expected] of WORLDS_2023) {
      expect(ris(edition, sex, bw, total)).toEqual(expected);
    }
  });

  it("reproduces archived 2025 and 2026 scores", () => {
    for (const [edition, sex, bw, total, expected] of ARCHIVE) {
      expect(ris(edition, sex, bw, total)).toEqual(expected);
    }
  });

  it("gives no score without a formula, bodyweight or total", () => {
    expect(ris(2026, "Mx", 80, 400)).toEqual(0);
    expect(ris(2026, "M", 0, 400)).toEqual(0);
    expect(ris(2026, "M", 80, 0)).toEqual(0);
  });
});
