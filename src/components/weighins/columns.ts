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

// The per-lift columns of the Weigh-ins table, shared by its header and rows.

import { Lift, Sport } from "../../types/dataTypes";
import { checkExhausted } from "../../types/utils";

export type WeighinsColumn = { kind: "rack"; lift: "S" | "B" } | { kind: "opener"; lift: Lift };

export const getWeighinsColumns = (sport: Sport): Array<WeighinsColumn> => {
  switch (sport) {
    case "powerlifting":
      return [
        { kind: "rack", lift: "S" },
        { kind: "opener", lift: "S" },
        { kind: "rack", lift: "B" },
        { kind: "opener", lift: "B" },
        { kind: "opener", lift: "D" },
      ];
    case "streetlifting":
      // The belt lifts need no rack, but the squat still does.
      return [
        { kind: "opener", lift: "M" },
        { kind: "opener", lift: "P" },
        { kind: "opener", lift: "I" },
        { kind: "rack", lift: "S" },
        { kind: "opener", lift: "S" },
      ];
    default:
      checkExhausted(sport);
      return [];
  }
};
