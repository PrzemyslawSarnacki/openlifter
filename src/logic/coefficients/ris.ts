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

// Defines the calculation of RIS points for streetlifting.
//
// The Relative Index for Streetlifting was created by Waris Radji and
// Mathieu Ardoin, <https://warisradji.com/ris/>. The constants are refitted
// each year, so a score only means something next to the edition that
// produced it.
//
//   RIS = Total * 100 / f(BW)
//   f(x) = A + (K - A) / (1 + Q * e^(-B * (x - v)))
//
// f(BW) is the total an elite athlete of that bodyweight is expected to lift,
// fitted to totals of all four lifts (Muscle-up, Pull-up, Dips, Squat).
//
// Constants match the OpenStreetlifting implementation (osl_domain/src/ris.rs).

import { Sex } from "../../types/dataTypes";
import { checkExhausted } from "../../types/utils";

export type RisEdition = 2024 | 2025 | 2026;

type RisConstants = {
  a: number;
  k: number;
  b: number;
  v: number;
  q: number;
};

const MEN_2024: RisConstants = {
  a: 308.5,
  k: 536.363293273545,
  b: 0.1013742998889087,
  v: 60.39746396108519,
  q: 2.2100554021356436,
};
const WOMEN_2024: RisConstants = {
  a: 180.83333333333334,
  k: 241.74894812447127,
  b: 0.24737447093352963,
  v: 50.192523991912516,
  q: 1.3834293214001367,
};
const MEN_2025: RisConstants = {
  a: 338.0,
  k: 549.0,
  b: 0.11354,
  v: 74.777,
  q: 0.53096,
};
const WOMEN_2025: RisConstants = {
  a: 164.0,
  k: 270.0,
  b: 0.13776,
  v: 57.855,
  q: 0.37089,
};
const MEN_2026: RisConstants = {
  a: 335.5625,
  k: 556.1103380806655,
  b: 0.10289374204365953,
  v: 76.74125992622565,
  q: 0.4973075488457353,
};
const WOMEN_2026: RisConstants = {
  a: 189.0625,
  k: 281.8317115772956,
  b: 0.28812554082125424,
  v: 69.83492229989282,
  q: 0.004337919108356886,
};

const getConstants = (edition: RisEdition, sex: "M" | "F"): RisConstants => {
  switch (edition) {
    case 2024:
      return sex === "M" ? MEN_2024 : WOMEN_2024;
    case 2025:
      return sex === "M" ? MEN_2025 : WOMEN_2025;
    case 2026:
      return sex === "M" ? MEN_2026 : WOMEN_2026;
    default:
      checkExhausted(edition);
      return MEN_2026;
  }
};

// The total an elite athlete of this bodyweight is expected to lift.
const benchmark = (c: RisConstants, bodyweightKg: number): number => {
  return c.a + (c.k - c.a) / (1.0 + c.q * Math.exp(-c.b * (bodyweightKg - c.v)));
};

// Calculates RIS points, rounded to two decimal places like published scores.
//
// The formula is defined only for men and women: Mx lifters receive 0,
// as do lifters without a recorded bodyweight.
export const ris = (edition: RisEdition, sex: Sex, bodyweightKg: number, totalKg: number): number => {
  if (bodyweightKg <= 0 || totalKg <= 0) return 0;

  switch (sex) {
    case "M":
    case "F": {
      const score = (totalKg * 100.0) / benchmark(getConstants(edition, sex), bodyweightKg);
      // Scores are irrational in practice, so exact midpoints don't arise and
      // the rounding mode matches OpenStreetlifting's round_dp(2).
      return Math.round(score * 100) / 100;
    }
    case "Mx":
      return 0;
    default:
      checkExhausted(sex);
      return 0;
  }
};
