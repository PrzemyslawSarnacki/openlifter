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

// Rules presets: a meet's competition rules saved under a name, so the next
// meet of the same federation can start from them. A few come built in;
// organizers can save their own and share them as files.

import { MeetState } from "../types/stateTypes";
import { Sport } from "../types/dataTypes";

// The meet settings that make up a federation's rules. Venue details, like
// the bar and plates, and the meet's own name and date stay out.
export const PRESET_FIELDS = [
  "sport",
  "meetEvents",
  "formula",
  "divisions",
  "weightClassesKgMen",
  "weightClassesKgWomen",
  "weightClassesKgMx",
  "allow4thAttempts",
  "declarationTimerSeconds",
  "declarationIncreaseKg",
  "minAttemptIncreaseKg",
  "ageCoefficients",
  "roundTotalsDown",
] as const;

export type PresetField = (typeof PRESET_FIELDS)[number];

export type RulesPreset = {
  readonly name: string;
  readonly source?: string; // Where the rules come from, so organizers can check them.
  readonly rules: Partial<Pick<MeetState, PresetField>>;
};

// Built-in presets carry only what their source states; anything else is
// left as the meet has it.
export const BUILT_IN_PRESETS: ReadonlyArray<RulesPreset> = [
  {
    name: "Streetlifting MPDS · men 66–101+ · women 52–70+",
    source: "Classes and lift order as in the Italian streetlifting rulebook 2025.2",
    rules: {
      sport: "streetlifting",
      meetEvents: ["MPIS"],
      weightClassesKgMen: [66, 73, 80, 87, 94, 101],
      weightClassesKgWomen: [52, 57, 63, 70],
    },
  },
  {
    name: "ISF classic · pull-up + dips · +1.25 kg if undeclared",
    source: "ISF Technical Rules v5.2 (men's classes) and the ISF rules FAQ (1.25 kg increase)",
    rules: {
      sport: "streetlifting",
      meetEvents: ["PI"],
      weightClassesKgMen: [56, 60, 67.5, 75, 82.5, 90, 100, 110],
      declarationIncreaseKg: 1.25,
    },
  },
];

// Takes the preset fields out of a meet.
export const makePreset = (name: string, meet: MeetState): RulesPreset => {
  const rules: { [key: string]: unknown } = {};
  for (const field of PRESET_FIELDS) rules[field] = meet[field];
  return { name: name.trim(), rules: rules as RulesPreset["rules"] };
};

const isNumberArray = (x: unknown): boolean => Array.isArray(x) && x.every((n) => typeof n === "number" && n > 0);

// Checks a preset read from a file or the browser, keeping only known fields
// of the right kind. Returns null if it isn't a preset at all.
export const readPreset = (x: unknown): RulesPreset | null => {
  if (typeof x !== "object" || x === null) return null;
  const obj = x as { [key: string]: unknown };
  if (typeof obj.name !== "string" || obj.name.trim() === "") return null;
  if (typeof obj.rules !== "object" || obj.rules === null) return null;
  const given = obj.rules as { [key: string]: unknown };

  const rules: { [key: string]: unknown } = {};
  const sport = given.sport;
  if (sport === "powerlifting" || sport === "streetlifting") rules.sport = sport as Sport;
  for (const field of ["weightClassesKgMen", "weightClassesKgWomen", "weightClassesKgMx"]) {
    if (isNumberArray(given[field])) rules[field] = given[field];
  }
  if (Array.isArray(given.meetEvents) && given.meetEvents.every((e) => typeof e === "string")) {
    rules.meetEvents = given.meetEvents;
  }
  if (Array.isArray(given.divisions) && given.divisions.every((d) => typeof d === "string")) {
    rules.divisions = given.divisions;
  }
  for (const field of ["formula", "ageCoefficients"]) {
    if (typeof given[field] === "string") rules[field] = given[field];
  }
  for (const field of ["allow4thAttempts", "roundTotalsDown"]) {
    if (typeof given[field] === "boolean") rules[field] = given[field];
  }
  for (const field of ["declarationTimerSeconds", "declarationIncreaseKg", "minAttemptIncreaseKg"]) {
    const n = given[field];
    if (typeof n === "number" && isFinite(n) && n >= 0) rules[field] = n;
  }
  const source = typeof obj.source === "string" ? obj.source : undefined;
  return { name: obj.name.trim(), ...(source ? { source } : {}), rules: rules as RulesPreset["rules"] };
};

// Reads a presets file: a list of presets, or a single one.
export const readPresetsFile = (text: string): Array<RulesPreset> | null => {
  try {
    const parsed = JSON.parse(text);
    const list = Array.isArray(parsed) ? parsed : [parsed];
    const presets = list.map(readPreset).filter((p): p is RulesPreset => p !== null);
    return presets.length > 0 ? presets : null;
  } catch (e) {
    return null;
  }
};

// The presets saved in this browser.
const STORAGE_KEY = "openlifter-rules-presets";

export const loadSavedPresets = (): Array<RulesPreset> => {
  try {
    return readPresetsFile(window.localStorage.getItem(STORAGE_KEY) ?? "[]") ?? [];
  } catch (e) {
    return [];
  }
};

// Saves presets in this browser, replacing any with the same name.
export const savePresets = (presets: ReadonlyArray<RulesPreset>): Array<RulesPreset> => {
  const byName = new Map<string, RulesPreset>();
  for (const p of [...loadSavedPresets(), ...presets]) byName.set(p.name, p);
  const all = Array.from(byName.values());
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  return all;
};

export const deleteSavedPreset = (name: string): Array<RulesPreset> => {
  const remaining = loadSavedPresets().filter((p) => p.name !== name);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(remaining));
  return remaining;
};
