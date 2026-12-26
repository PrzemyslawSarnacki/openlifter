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

import rootReducer from "../reducers/rootReducer";
import { BUILT_IN_PRESETS, makePreset, readPresetsFile, savePresets, loadSavedPresets } from "./presets";
import { GlobalState } from "../types/stateTypes";

const initial = (): GlobalState => rootReducer(undefined, { type: "@@INIT" } as any);

describe("rules presets", () => {
  beforeEach(() => window.localStorage.clear());

  it("saves a meet's rules but not its venue or name", () => {
    const meet = {
      ...initial().meet,
      name: "Street Open",
      declarationTimerSeconds: 60,
      squatBarAndCollarsWeightKg: 25,
    };
    const preset = makePreset("  Polish League  ", meet);
    expect(preset.name).toEqual("Polish League");
    expect(preset.rules.declarationTimerSeconds).toEqual(60);
    expect(preset.rules).not.toHaveProperty("name");
    expect(preset.rules).not.toHaveProperty("squatBarAndCollarsWeightKg");
  });

  it("reads back a saved file and drops anything unknown or invalid", () => {
    const text = JSON.stringify([
      makePreset("A", initial().meet),
      { name: "B", rules: { weightClassesKgMen: [75, -1], declarationTimerSeconds: 90, name: "evil", plates: [] } },
      { rules: {} },
      "nonsense",
    ]);
    const presets = readPresetsFile(text);
    expect(presets?.map((p) => p.name)).toEqual(["A", "B"]);
    expect(presets?.[1].rules).toEqual({ declarationTimerSeconds: 90 });
    expect(readPresetsFile("not json")).toBeNull();
    expect(readPresetsFile("[]")).toBeNull();
  });

  it("keeps presets in the browser, replacing one with the same name", () => {
    savePresets([makePreset("A", initial().meet)]);
    savePresets([
      { name: "A", rules: { allow4thAttempts: false } },
      { name: "B", rules: {} },
    ]);
    expect(loadSavedPresets().map((p) => [p.name, p.rules.allow4thAttempts])).toEqual([
      ["A", false],
      ["B", undefined],
    ]);
  });

  it("built-in presets are valid and say where their rules come from", () => {
    for (const preset of BUILT_IN_PRESETS) {
      expect(readPresetsFile(JSON.stringify(preset))?.[0]).toEqual(preset);
      expect(preset.source).toBeTruthy();
    }
  });
});
